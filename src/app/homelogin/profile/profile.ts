import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { animeService, status } from '../../services/anime';
import { AnimeCard } from '../../services/anime-card/anime-card';
import { ProfileService } from '../../services/profile';
import { AuthService } from '../../services/auth';

type Tipe = 'banner' | 'avatar';
const maxSize = 5 * 1024 * 1024;
const permitted = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const maxName = 20;
const maxBio = 250;

type tab = 'Pendientes' | 'Finalizados' | 'Favoritos' | 'Próximamente' | 'Todos';

@Component({
  imports: [RouterLink, AnimeCard],
  selector: 'app-profile',
  styleUrl: './profile.css',
  templateUrl: './profile.html',
})
export class Profile {
  private anime = inject(animeService);
  private profile = inject(ProfileService);
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly maxName = maxName;
  readonly maxBio = maxBio;
  readonly tabs: tab[] = ['Todos', 'Pendientes', 'Finalizados', 'Favoritos', 'Próximamente'];

  titulo = 'Mi Perfil';

  userName = this.profile.name;
  bio = this.profile.bio;
  bannerUrl = this.profile.banner;
  avatarUrl = this.profile.avatar;
  adultAllowed = this.profile.adultAllowed;

  edit = signal(false);
  saving = signal(false);

  sketchName = signal('');
  sketchBio = signal('');
  sketchBanner = signal<string | null>(null);
  sketchAvatar = signal<string | null>(null);
  sketchAdult = signal(false);
  error = signal('');

  private bannerFile: File | null = null;
  private avatarFile: File | null = null;

  tab = signal<tab>('Todos');
  query = signal('');

  private matches(tab: tab) {
    return (c: { favorito: boolean; estado: string | null }) => {
      if (tab === 'Todos') return c.favorito || c.estado !== null;
      if (tab === 'Favoritos') return c.favorito;
      return c.estado === tab;
    };
  }

  count(tab: tab): number {
    return this.anime.mine().filter(this.matches(tab)).length;
  }

  visible = computed(() => {
    const q = this.query().toLowerCase().trim();
    return this.anime.mine()
      .filter(this.matches(this.tab()))
      .filter(c => c.title.toLowerCase().includes(q));
  });

  toggleFavorito(id: number): void {
    void this.anime.toggleFavorito(id);
  }

  addStatus(id: number, estado: status | null): void {
    void this.anime.setStatus(id, estado);
  }

  avatarEdit(): void {
    this.sketchBanner.set(this.bannerUrl());
    this.sketchAvatar.set(this.avatarUrl());
    this.sketchName.set(this.userName());
    this.sketchBio.set(this.bio());
    this.sketchAdult.set(this.profile.showAdult());
    this.bannerFile = null;
    this.avatarFile = null;
    this.error.set('');
    this.edit.set(true);
  }

  cancell(): void {
    this.edit.set(false);
  }

  async save(): Promise<void> {
    const name = this.sketchName().trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) {
      this.error.set('El nombre debe tener de 3 a 20 caracteres: letras, números o guion bajo.');
      return;
    }

    const adultBefore = this.profile.showAdult();
    this.saving.set(true);
    const err = await this.profile.update({
      name,
      bio: this.sketchBio().trim(),
      bannerFile: this.bannerFile,
      removeBanner: this.sketchBanner() === null,
      avatarFile: this.avatarFile,
      removeAvatar: this.sketchAvatar() === null,
      showAdult: this.sketchAdult(),
    });
    this.saving.set(false);

    if (err) {
      this.error.set(err);
      return;
    }
    if (this.profile.showAdult() !== adultBefore) await this.anime.reload();
    this.edit.set(false);
  }

  remove(tipe: Tipe): void {
    if (tipe === 'banner') {
      this.sketchBanner.set(null);
      this.bannerFile = null;
    } else {
      this.sketchAvatar.set(null);
      this.avatarFile = null;
    }
  }

  async onFileSelected(event: Event, tipe: Tipe): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!permitted.includes(file.type)) {
      this.error.set('Solo se permiten PNG, JPG, WEBP o GIF.');
      return;
    }
    if (file.size > maxSize) {
      this.error.set('El límite de tamaño es de 5MB.');
      return;
    }

    this.error.set('');
    const dataUrl = await this.readFile(file);
    if (tipe === 'banner') {
      this.sketchBanner.set(dataUrl);
      this.bannerFile = file;
    } else {
      this.sketchAvatar.set(dataUrl);
      this.avatarFile = file;
    }
  }

  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  async loguout(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigate(['/home']);
  }
}