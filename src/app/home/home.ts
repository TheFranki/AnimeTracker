import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { animeService } from '../services/anime';
import { AnimeCard } from '../services/anime-card/anime-card';

@Component({
  selector: 'app-home',
  imports: [RouterLink, FormsModule, AnimeCard],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private anime = inject(animeService);

  titulo = 'AniList';
  search = signal('');

  cards = this.anime.cards;
  loading = this.anime.loading;
  error = this.anime.error;
  hasMore = this.anime.hasMore;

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

  loadMore(): void {
    void this.anime.loadMore();
  }
}