import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { animeService, status } from '../services/anime';
import { AnimeCard } from '../services/anime-card/anime-card';
import { ProfileService } from '../services/profile';

@Component({
  imports: [RouterLink, FormsModule, AnimeCard],
  selector: 'app-homelogin',
  styleUrl: './homelogin.css',
  templateUrl: './homelogin.html',
})
export class Homelogin {
  private anime = inject(animeService);
  private profile = inject(ProfileService);

  titulo = 'AniList';
  search = signal('');

  cards = this.anime.cards;
  loading = this.anime.loading;
  error = this.anime.error;
  hasMore = this.anime.hasMore;

  profileImage = computed(() => this.profile.avatar());
  profileName = computed(() => this.profile.name());

  private first = true;

  constructor() {
    effect(onCleanup => {
      const q = this.search();
      const delay = this.first ? 0 : 400;
      this.first = false;
      const t = setTimeout(() => void this.anime.search(q), delay);
      onCleanup(() => clearTimeout(t));
    });
  }

  toggleFavorito(id: number): void {
    void this.anime.toggleFavorito(id);
  }

  addStatus(id: number, estado: status | null): void {
    void this.anime.setStatus(id, estado);
  }

  loadMore(): void {
    void this.anime.loadMore();
  }
}