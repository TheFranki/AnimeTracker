import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Filters, animeService, status } from '../services/anime';
import { GENRE_LABEL } from '../services/anime-labels';
import { AnimeCard } from '../services/anime-card/anime-card';

@Component({
  selector: 'app-catalog',
  imports: [FormsModule, AnimeCard],
  templateUrl: './catalog.html',
  styleUrl: './catalog.css',
})
export class Catalog {
  private anime = inject(animeService);

  interactive = input(false);

  titulo = 'AniList';

  readonly formats: Array<[string, string]> = [
    ['', 'Todos los tipos'], ['TV', 'TV'], ['MOVIE', 'Película'],
    ['OVA', 'OVA'], ['ONA', 'ONA'], ['SPECIAL', 'Especial'],
  ];
  readonly genres: Array<[string, string]> = [['', 'Todos los géneros'], ...Object.entries(GENRE_LABEL)];
  readonly years: string[] = Array.from(
    { length: new Date().getFullYear() + 1 - 1970 + 1 },
    (_, i) => String(new Date().getFullYear() + 1 - i)
  );
  readonly airings: Array<[string, string]> = [
    ['', 'Cualquier emisión'], ['RELEASING', 'En emisión'],
    ['FINISHED', 'Finalizado'], ['NOT_YET_RELEASED', 'Próximamente'],
  ];
  readonly sorts: Array<[string, string]> = [
    ['', 'Más populares'], ['SCORE_DESC', 'Mejor puntuación'],
    ['TITLE_ROMAJI', 'Título A-Z'], ['TITLE_ROMAJI_DESC', 'Título Z-A'],
  ];

  search = signal('');
  format = signal('');
  genre = signal('');
  year = signal('');
  airing = signal('');
  sort = signal('');

  hasFilters = computed(
    () => !!(this.format() || this.genre() || this.year() || this.airing() || this.sort())
  );

  cards = this.anime.cards;
  loading = this.anime.loading;
  error = this.anime.error;
  hasMore = this.anime.hasMore;

  private first = true;

  constructor() {
    effect(onCleanup => {
      const f: Filters = {
        search: this.search().trim(),
        format: this.format(),
        genre: this.genre(),
        year: this.year(),
        airing: this.airing(),
        sort: this.sort(),
      };
      const delay = this.first ? 0 : 400;
      this.first = false;
      const t = setTimeout(() => void this.anime.applyFilters(f), delay);
      onCleanup(() => clearTimeout(t));
    });
  }

  clear(): void {
    this.format.set('');
    this.genre.set('');
    this.year.set('');
    this.airing.set('');
    this.sort.set('');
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