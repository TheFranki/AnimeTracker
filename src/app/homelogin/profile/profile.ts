import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

type Tipe = 'banner' | 'avatar';
const maxSize = 5 * 1024 * 1024;
const permitted = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

@Component({
  imports: [RouterLink],
  selector: 'app-profile',
  styleUrl: './profile.css',
  templateUrl: './profile.html',
})
export class Profile {
  titulo = 'Mi Perfil';

  edit = signal(false);
  bannerUrl = signal<string | null>(null);
  avatarUrl = signal<string | null>(null);

  sketchBanner = signal<string | null>(null);
  sketchAvatar = signal<string | null>(null);
  error = signal('');

  avatarEdit(): void {
    this.sketchBanner.set(this.bannerUrl());
    this.sketchAvatar.set(this.avatarUrl());
    this.error.set('');
    this.edit.set(true);
  }

  cancell(): void {
    this.edit.set(false);
  }

  save(): void {
    this.bannerUrl.set(this.sketchBanner());
    this.avatarUrl.set(this.sketchAvatar());
    try {
      localStorage.setItem('profile', JSON.stringify({
        banner: this.bannerUrl(), avatar: this.avatarUrl()
      }));
    } catch {
      this.error.set('No se pudo guardar.');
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