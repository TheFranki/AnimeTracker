import { Component, effect, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Filters, animeService, status } from '../services/anime';
import { GENRE_LABEL } from '../services/anime-labels';
import { CatalogFilters } from '../services/catalog-filters';
import { AnimeCard } from '../services/anime-card/anime-card';
import { Pagination } from '../shared/pagination/pagination';
import { ProfileService } from '../services/profile';
import { cleanSearch } from '../services/text-guard';

@Component({
  selector: 'app-catalog',
  imports: [FormsModule, AnimeCard, Pagination],
  templateUrl: './catalog.html',
  styleUrl: './catalog.css',
})
export class Catalog {
  private anime = inject(animeService);
  private state = inject(CatalogFilters);

  private profile = inject(ProfileService);
  showAdult = this.profile.showAdult;
  adult = this.state.adult;

  interactive = input(false);
  titulo = 'Otakumi';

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
    ['', 'Más populares'],
    ['START_DATE_DESC', 'Más recientes'],
    ['START_DATE', 'Más antiguos'],
    ['TITLE_ROMAJI', 'Título A-Z'],
    ['TITLE_ROMAJI_DESC', 'Título Z-A'],
  ];

  readonly origins: Array<[string, string]> = [
    ['JP', 'Solo Japón'], ['', 'Todos los países'], ['CN', 'China'], ['KR', 'Corea'],
  ];

  readonly availabilities: Array<[string, string]> = [
    ['intl', 'Disponible fuera de Japón'], ['', 'Todo (incluye solo Japón)'],
  ];



  search = this.state.search;
  format = this.state.format;
  genre = this.state.genre;
  year = this.state.year;
  airing = this.state.airing;
  sort = this.state.sort;
  hasFilters = this.state.hasFilters;

  cards = this.anime.cards;
  loading = this.anime.loading;
  error = this.anime.error;
  page = this.anime.page;
  knownLast = this.anime.knownLast;
  ended = this.anime.ended;

  origin = this.state.origin;

  availability = this.state.availability;

  private first = true;

  constructor() {
    effect(onCleanup => {
      const f: Filters = {
        search: cleanSearch(this.search()),
        format: this.format(),
        genre: this.genre(),
        year: this.year(),
        airing: this.airing(),
        sort: this.sort(),
        adult: this.showAdult() ? this.adult() : '',
        origin: this.origin(),
        availability: this.availability(),
      };
      const delay = this.first ? 0 : 400;
      this.first = false;
      const t = setTimeout(() => void this.anime.applyFilters(f), delay);
      onCleanup(() => clearTimeout(t));
    });
  }

  clear(): void {
    this.state.clearFilters();
  }

  toggleFavorito(id: number): void {
    void this.anime.toggleFavorito(id);
  }

  addStatus(id: number, estado: status | null): void {
    void this.anime.setStatus(id, estado);
  }

  async goTo(n: number): Promise<void> {
    await this.anime.goToPage(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}