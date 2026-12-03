import { Component, ElementRef, HostListener, WritableSignal, computed, inject, input, output, signal, } from '@angular/core';
import { cardContent, status } from '../../services/anime';
import { AnimeCard } from '../../services/anime-card/anime-card';
import { GENRE_LABEL } from '../../services/anime-labels';

type Tab = 'Todos' | 'Favoritos' | status;
type Sort = 'az' | 'za' | 'new' | 'old';
type Scope = 'all' | 'common' | 'discover';

@Component({
  selector: 'app-collection',
  imports: [AnimeCard],
  templateUrl: './collection.html',
  styleUrl: './collection.css',
})
export class Collection {
  cards = input.required<cardContent[]>();
  interactive = input(true);
  compare = input(false);
  mineCount = input(0);
  heading = input('Historias que se quedan');
  emptyText = input('Aún no hay animes en esta lista.');

  toggle = output<number>();
  changeStatus = output<{ id: number; estado: status | null }>();

  readonly tabs: Tab[] = ['Todos', 'Viendo', 'Pendientes', 'Pausa', 'Finalizados', 'Favoritos', 'Próximamente'];
  readonly statTabs: Tab[] = ['Viendo', 'Pendientes', 'Pausa', 'Finalizados', 'Próximamente', 'Favoritos'];
  readonly scopes: Array<[Scope, string]> = [
    ['all', 'Toda su colección'], ['common', 'En común'], ['discover', 'Para descubrir'],
  ];
  readonly sorts: Array<[Sort, string]> = [
    ['az', 'Título A-Z'], ['za', 'Título Z-A'], ['new', 'Más recientes'], ['old', 'Más antiguos'],
  ];
  readonly formatOptions: Array<[string, string]> = [
    ['TV', 'TV'], ['MOVIE', 'Película'], ['OVA', 'OVA'], ['ONA', 'ONA'], ['SPECIAL', 'Especial'],
  ];
  readonly airingOptions: Array<[string, string]> = [
    ['RELEASING', 'En emisión'], ['FINISHED', 'Finalizado'], ['NOT_YET_RELEASED', 'Próximamente'],
  ];
  readonly genreOptions: Array<[string, string]> = Object.entries(GENRE_LABEL);

  tab = signal<Tab>('Todos');
  query = signal('');
  scope = signal<Scope>('all');
  sort = signal<Sort>('az');
  formats = signal<string[]>([]);
  airings = signal<string[]>([]);
  genres = signal<string[]>([]);
  open = signal(false);

  private host = inject(ElementRef<HTMLElement>);

  private base(c: cardContent) {
    return c.other ?? c;
  }

  private inTab(tab: Tab) {
    return (c: cardContent) => {
      const b = this.base(c);
      if (tab === 'Todos') return b.favorito || b.estado !== null;
      if (tab === 'Favoritos') return b.favorito;
      return b.estado === tab;
    };
  }

  private mineHas(c: cardContent): boolean {
    return c.favorito || c.estado !== null;
  }

  count(tab: Tab): number {
    return this.cards().filter(this.inTab(tab)).length;
  }

  total = computed(() => this.count('Todos'));

  common = computed(() => (this.compare() ? this.cards().filter(c => this.mineHas(c)).length : 0));
  discover = computed(() => this.cards().length - this.common());

  matchPct = computed<number | null>(() => {
    const theirs = this.cards().length;
    const mine = this.mineCount();
    if (!theirs || !mine) return null;
    const union = theirs + mine - this.common();
    return Math.round((this.common() / union) * 100);
  });

  activeCount = computed(
    () => this.formats().length + this.airings().length + this.genres().length + (this.sort() !== 'az' ? 1 : 0)
  );

  filtering = computed(() => !!this.query().trim() || this.activeCount() > 0);

  visible = computed(() => {
    const q = this.query().toLowerCase().trim();
    const fm = this.formats();
    const ai = this.airings();
    const gn = this.genres();
    const scope = this.compare() ? this.scope() : 'all';
    const inTab = this.inTab(this.tab());

    const list = this.cards().filter(c => {
      if (!inTab(c)) return false;
      if (q && !c.title.toLowerCase().includes(q)) return false;
      if (fm.length && !(c.format && fm.includes(c.format))) return false;
      if (ai.length && !(c.airing && ai.includes(c.airing))) return false;
      if (gn.length && !gn.every(g => c.genres.includes(g))) return false;
      if (scope === 'common' && !this.mineHas(c)) return false;
      if (scope === 'discover' && this.mineHas(c)) return false;
      return true;
    });

    const byTitle = (a: cardContent, b: cardContent) => a.title.localeCompare(b.title, 'es');
    const s = this.sort();
    return [...list].sort((a, b) => {
      if (s === 'za') return byTitle(b, a);
      if (s === 'new') return (b.year ?? 0) - (a.year ?? 0) || byTitle(a, b);
      if (s === 'old') return (a.year ?? 9999) - (b.year ?? 9999) || byTitle(a, b);
      return byTitle(a, b);
    });
  });

  scopeCount(s: Scope): number {
    if (s === 'common') return this.common();
    if (s === 'discover') return this.discover();
    return this.cards().length;
  }

  toggleIn(list: WritableSignal<string[]>, value: string): void {
    list.update(a => (a.includes(value) ? a.filter(x => x !== value) : [...a, value]));
  }

  clearFilters(): void {
    this.formats.set([]);
    this.airings.set([]);
    this.genres.set([]);
    this.sort.set('az');
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: Event): void {
    if (!this.host.nativeElement.contains(event.target)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open.set(false);
  }
}