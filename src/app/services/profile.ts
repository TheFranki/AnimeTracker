import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { cleanText, hasMarkup } from '../services/text-guard';

const BUCKET = 'profile-media';

const EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export type ProfileUpdate = {
  name: string;
  bio: string;
  bannerFile: File | null;
  removeBanner: boolean;
  avatarFile: File | null;
  removeAvatar: boolean;
  showAdult: boolean;
  isPublic: boolean;
};

const isAdultAge = (birth?: string | null): boolean => {
  if (!birth) return false;

  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 18);

  return new Date(`${birth}T00:00:00`) <= limit;
};

@Injectable({ providedIn: 'root' })
export class ProfileService {

  private auth = inject(AuthService);

  readonly name = signal('');
  readonly bio = signal('');
  readonly banner = signal<string | null>(null);
  readonly avatar = signal<string | null>(null);
  readonly showAdult = signal(false);
  readonly adultAllowed = signal(false);
  readonly isPublic = signal(true);
  readonly createdAt = signal<string | null>(null);

  constructor() {
    effect(() => {
      const uid = this.auth.userId();
      untracked(() => void this.load(uid));
    });
  }

  private async load(uid: string | null): Promise<void> {
    if (!uid) {
      this.name.set('');
      this.bio.set('');
      this.banner.set(null);
      this.avatar.set(null);
      this.showAdult.set(false);
      this.adultAllowed.set(false);
      this.isPublic.set(true);
      this.createdAt.set(null);
      return;
    }

    const { data, error } = await this.auth.supabase
      .from('profiles')
      .select(
        'username,bio,avatar_url,banner_url,birth_date,show_adult,is_public,created_at'
      )
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      console.error('profiles select:', error);
    }

    if (!data) {
      console.warn('profiles select: no hay perfil para este usuario', uid);
    }

    if (this.auth.userId() !== uid || !data) return;

    this.name.set(data.username);
    this.bio.set(data.bio ?? '');
    this.banner.set(data.banner_url);
    this.avatar.set(data.avatar_url);
    this.isPublic.set(data.is_public ?? true);

    this.adultAllowed.set(isAdultAge(data.birth_date));
    this.showAdult.set(
      !!data.show_adult && isAdultAge(data.birth_date)
    );

    this.createdAt.set(data.created_at ?? null);
  }

  async update(u: ProfileUpdate): Promise<string | null> {
    const uid = this.auth.userId();

    if (!uid) {
      return 'Tu sesión expiró. Inicia sesión de nuevo.';
    }

    // Limpiar y validar nombre y biografía
    const name = cleanText(u.name);
    const bio = cleanText(u.bio);

    if (!name) {
      return 'El nombre de usuario no puede estar vacío.';
    }

    if (hasMarkup(bio)) {
      return 'La biografía no puede contener los símbolos < y >.';
    }

    const storage = this.auth.supabase.storage.from(BUCKET);

    const uploaded: string[] = [];
    const obsolete: string[] = [];

    const resolve = async (
      kind: 'banner' | 'avatar',
      file: File | null,
      remove: boolean,
      current: string | null
    ): Promise<string | null> => {

      if (file) {
        // Validar tipo de archivo
        if (!EXT[file.type]) {
          throw new Error('Formato de imagen no permitido.');
        }

        const path = `${uid}/${kind}-${Date.now()}.${EXT[file.type]}`;

        const { error } = await storage.upload(path, file, {
          contentType: file.type,
          cacheControl: '31536000',
        });

        if (error) {
          console.error('storage upload:', error);

          throw new Error(
            `No se pudo subir ${kind === 'banner' ? 'el banner' : 'la foto'}.`
          );
        }

        uploaded.push(path);

        if (current) {
          obsolete.push(current);
        }

        return storage.getPublicUrl(path).data.publicUrl;
      }

      if (remove) {
        if (current) {
          obsolete.push(current);
        }

        return null;
      }

      return current;
    };

    try {
      const banner = await resolve(
        'banner',
        u.bannerFile,
        u.removeBanner,
        this.banner()
      );

      const avatar = await resolve(
        'avatar',
        u.avatarFile,
        u.removeAvatar,
        this.avatar()
      );

      const showAdult = u.showAdult && this.adultAllowed();

      const { data: rows, error } = await this.auth.supabase
        .from('profiles')
        .update({
          username: name,
          bio: bio,
          avatar_url: avatar,
          banner_url: banner,
          show_adult: showAdult,
          is_public: u.isPublic,
        })
        .eq('id', uid)
        .select('id');

      if (error) {
        console.error('profiles update:', error);

        throw new Error(
          error.code === '23505'
            ? 'Ese nombre de usuario ya está en uso.'
            : 'No se pudo guardar el perfil.'
        );
      }

      if (!rows || rows.length === 0) {
        console.error(
          'profiles update: 0 filas modificadas (¿falta el perfil?)'
        );

        throw new Error(
          'No se encontró tu perfil en la base de datos.'
        );
      }

      // Actualizar señales locales
      this.name.set(name);
      this.bio.set(bio);
      this.banner.set(banner);
      this.avatar.set(avatar);
      this.showAdult.set(showAdult);
      this.isPublic.set(u.isPublic);

      // Eliminar archivos antiguos
      const old = obsolete
        .map(url => this.pathOf(url))
        .filter((p): p is string => !!p);

      if (old.length) {
        const { error: removeError } = await storage.remove(old);

        if (removeError) {
          console.error('storage remove:', removeError);
        }
      }

      return null;

    } catch (e) {
      // Limpiar archivos subidos si el guardado falla
      if (uploaded.length) {
        const { error: cleanupError } = await storage.remove(uploaded);

        if (cleanupError) {
          console.error('storage cleanup:', cleanupError);
        }
      }

      return e instanceof Error
        ? e.message
        : 'No se pudo guardar el perfil.';
    }
  }

  private pathOf(url: string): string | null {
    const i = url.indexOf(`/${BUCKET}/`);

    return i < 0
      ? null
      : decodeURIComponent(
        url.slice(i + BUCKET.length + 2).split('?')[0]
      );
  }

  async setAdult(value: boolean): Promise<boolean | null> {
    const uid = this.auth.userId();

    if (!uid || !this.adultAllowed()) {
      return null;
    }

    const { error } = await this.auth.supabase
      .from('profiles')
      .update({ show_adult: value })
      .eq('id', uid);

    if (error) {
      console.error('profiles show_adult:', error);
      return null;
    }

    this.showAdult.set(value);

    return value;
  }
}
