import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { animeService, status } from '../../services/anime';
import { AnimeCard } from '../../services/anime-card/anime-card';
import { ProfileService } from '../../services/profile';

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

  readonly maxName = maxName;
  readonly maxBio = maxBio;
  readonly tabs: tab[] = ['Todos', 'Pendientes', 'Finalizados', 'Favoritos', 'Próximamente'];

  titulo = 'Mi Perfil';

  userName = this.profile.name;
  bio = this.profile.bio;
  bannerUrl = this.profile.banner;
  avatarUrl = this.profile.avatar;

  edit = signal(false);

  sketchName = signal('');
  sketchBio = signal('');
  sketchBanner = signal<string | null>(null);
  sketchAvatar = signal<string | null>(null);
  error = signal('');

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
    return this.anime.cards().filter(this.matches(tab)).length;
  }

  visible = computed(() => {
    const q = this.query().toLowerCase().trim();
    return this.anime.cards()
      .filter(this.matches(this.tab()))
      .filter(c => c.title.toLowerCase().includes(q));
  });

  toggleFavorito(id: number): void {
    this.anime.toggleFavorito(id);
  }

  addStatus(id: number, estado: status | null): void {
    this.anime.setStatus(id, estado);
  }

  avatarEdit(): void {
    this.sketchBanner.set(this.bannerUrl());
    this.sketchAvatar.set(this.avatarUrl());
    this.sketchName.set(this.userName());
    this.sketchBio.set(this.bio());
    this.error.set('');
    this.edit.set(true);
  }

  cancell(): void {
    this.edit.set(false);
  }

  save(): void {
    const name = this.sketchName().trim();
    if (!name) {
      this.error.set('El nombre no puede estar vacío.');
      return;
    }

    const sketch = this.profile.update({
      name,
      bio: this.sketchBio().trim(),
      banner: this.sketchBanner(),
      avatar: this.sketchAvatar(),
    });

    if (!sketch) {
      this.error.set('No se pudo guardar: las imágenes son muy pesadas.');
      return;
    }
    this.edit.set(false);
  }

  remove(tipe: Tipe): void {
    (tipe === 'banner' ? this.sketchBanner : this.sketchAvatar).set(null);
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
    (tipe === 'banner' ? this.sketchBanner : this.sketchAvatar).set(dataUrl);
  }

  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
}