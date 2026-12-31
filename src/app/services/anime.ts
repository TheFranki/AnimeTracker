import { Injectable, WritableSignal, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { ProfileService } from './profile';

export type status = 'Viendo' | 'Pendientes' | 'Pausa' | 'Finalizados' | 'Próximamente';

export const ESTADOS: status[] = ['Viendo', 'Pendientes', 'Pausa', 'Finalizados', 'Próximamente'];

export type Filters = {
  search: string;
  format: string;
  genre: string;
  year: string;
  airing: string;
  sort: string;
  adult: string;
  origin: string;
  availability: string;
};

export type cardContent = {
  id: number;
  title: string;
  imageUrl: string;
  favorito: boolean;
  estado: status | null;
  year: number | null;
  format: string | null;
  airing: string | null;
  genres: string[];
  other?: { favorito: boolean; estado: status | null };
};

export type AnimeDetail = {
  id: number;
  title: string;
  image_url: string;
  year: number | null;
  format: string | null;
  status: string | null;
  genres: string[];
  episodes: number | null;
  duration: number | null;
  season: string | null;
  studios: string[];
  synopsis: string | null;
  synopsis_es: string | null;
};

export type AnimeRow = {
  id: number;
  title: string;
  image_url: string;
  year: number | null;
  format: string | null;
  status: string | null;
  genres: string[];
};
export type Mark = { favorito: boolean; estado: status | null };
type SearchResult = { items: AnimeRow[]; hasNext: boolean };

type ListRow = {
  anime_id: number;
  title: string;
  image_url: string;
  year: number | null;
  format: string | null;
  airing: string | null;
  genres: string[] | null;
  favorito: boolean;
  estado: status | null;
};

const MAX_PAGE = 40;

const RECENT_DAYS = 180;

const HOME_MAX_PAGE = 5;

const HOME_FRESH_MS = 30 * 60 * 1000;

const HOME_STALE_MS = 24 * 60 * 60 * 1000;

const CACHE_PREFIX = 'anime-home:v7';

type HomeKind = 'featured' | 'recent';

type HomeState = {
  ids: WritableSignal<number[]>;
  loading: WritableSignal<boolean>;
  moreLoading: WritableSignal<boolean>;
  hasMore: WritableSignal<boolean>;
  error: WritableSignal<string>;
  page: number;
  req: number;
};

const HOME_BODY: Record<HomeKind, Record<string, unknown>> = {
  featured: { status: 'RELEASING', origin: 'JP', minDuration: 10, series: true, streaming: true, page: 1 },
  recent: {
    endedDays: RECENT_DAYS, origin: 'JP', minDuration: 10, minEpisodes: 4,
    sort: 'END_DATE_DESC', page: 1,
  },
};

const isAnimeRow = (r: any): r is AnimeRow =>
  !!r &&
  Number.isInteger(r.id) &&
  typeof r.title === 'string' &&
  typeof r.image_url === 'string' &&
  r.image_url.startsWith('https://') &&
  (r.year === null || Number.isInteger(r.year)) &&
  (r.format === null || typeof r.format === 'string') &&
  (r.status === null || typeof r.status === 'string') &&
  Array.isArray(r.genres) &&
  r.genres.every((g: unknown) => typeof g === 'string');

const toRow = (m: AnimeRow): AnimeRow => ({
  id: m.id,
  title: m.title,
  image_url: m.image_url,
  year: m.year ?? null,
  format: m.format ?? null,
  status: m.status ?? null,
  genres: m.genres ?? [],
});

@Injectable({ providedIn: 'root' })
export class animeService {
  private auth = inject(AuthService);
  private profile = inject(ProfileService);

  private known = signal<Map<number, AnimeRow>>(new Map());
  private marks = signal<Map<number, Mark>>(new Map());
  private catalogIds = signal<number[]>([]);
  private featuredIds = signal<number[]>([]);
  private recentIds = signal<number[]>([]);

  readonly loading = signal(false);
  readonly error = signal('');

  readonly featuredLoading = signal(false);
  readonly featuredMoreLoading = signal(false);
  readonly featuredHasMore = signal(false);
  readonly featuredError = signal('');

  readonly recentLoading = signal(false);
  readonly recentMoreLoading = signal(false);
  readonly recentHasMore = signal(false);
  readonly recentError = signal('');

  private readonly home: Record<HomeKind, HomeState> = {
    featured: {
      ids: this.featuredIds, loading: this.featuredLoading, moreLoading: this.featuredMoreLoading,
      hasMore: this.featuredHasMore, error: this.featuredError, page: 1, req: 0,
    },
    recent: {
      ids: this.recentIds, loading: this.recentLoading, moreLoading: this.recentMoreLoading,
      hasMore: this.recentHasMore, error: this.recentError, page: 1, req: 0,
    },
  };

  readonly page = signal(1);
  readonly knownLast = signal(1);
  readonly ended = signal(false);
  private filterKey = '';
  private loadedOnce = false;
  private requestId = 0;
  private handledUid: string | null | undefined = undefined;

  private filters: Filters = {
    search: '', format: '', genre: '', year: '', airing: '', sort: '', adult: '', origin: 'JP',
    availability: 'intl',
  };

  readonly cards = computed(() =>
    this.catalogIds()
      .map(id => this.toCard(id))
      .filter((c): c is cardContent => !!c)
  );

  readonly featured = computed(() =>
    this.featuredIds()
      .map(id => this.toCard(id))
      .filter((c): c is cardContent => !!c)
  );

  readonly recent = computed(() =>
    this.recentIds()
      .map(id => this.toCard(id))
      .filter((c): c is cardContent => !!c)
  );

  readonly mine = computed(() => {
    const marks = this.marks();
    return [...this.known().keys()]
      .filter(id => {
        const m = marks.get(id);
        return !!m && (m.favorito || m.estado !== null);
      })
      .map(id => this.toCard(id))
      .filter((c): c is cardContent => !!c)
      .sort((a, b) => a.title.localeCompare(b.title));
  });

  constructor() {
    effect(() => {
      const uid = this.auth.userId();
      untracked(() => void this.onUserChange(uid));
    });
  }

  markOf(id: number): Mark {
    return this.marks().get(id) ?? { favorito: false, estado: null };
  }

  peek(id: number): AnimeRow | null {
    const row = this.known().get(id);
    if (!row) return null;
    if (row.genres.includes('Hentai') && !this.profile.showAdult()) return null;
    return row;
  }

  private toCard(id: number): cardContent | null {
    const row = this.known().get(id);
    if (!row) return null;
    if (row.genres.includes('Hentai') && !this.profile.showAdult()) return null;
    const m = this.marks().get(id);
    return {
      id: row.id,
      title: row.title,
      imageUrl: row.image_url,
      favorito: m?.favorito ?? false,
      estado: m?.estado ?? null,
      year: row.year ?? null,
      format: row.format ?? null,
      airing: row.status ?? null,
      genres: row.genres ?? [],
    };
  }

  private addKnown(rows: AnimeRow[]): void {
    this.known.update(map => {
      const next = new Map(map);
      rows.forEach(r => next.set(r.id, r));
      return next;
    });
  }

  remember(cards: cardContent[]): void {
    this.addKnown(cards.map(c => ({
      id: c.id,
      title: c.title,
      image_url: c.imageUrl,
      year: c.year,
      format: c.format,
      status: c.airing,
      genres: c.genres,
    })));
  }

  async applyFilters(f: Filters): Promise<void> {
    const key = JSON.stringify(f);
    if (key === this.filterKey && this.loadedOnce) return;
    this.filterKey = key;
    this.filters = f;
    this.catalogIds.set([]);
    this.knownLast.set(1);
    this.ended.set(false);
    await this.fetchPage(1);
  }

  async goToPage(n: number): Promise<void> {
    if (this.loading() || n < 1 || n > this.knownLast() || n === this.page()) return;
    await this.fetchPage(n);
  }

  private async fetchPage(target: number): Promise<void> {
    const mine = ++this.requestId;
    this.loading.set(true);
    this.error.set('');

    const f = this.filters;
    const { data, error } = await this.auth.supabase.functions.invoke<SearchResult>('anime-search', {
      body: {
        search: f.search,
        format: f.format,
        genre: f.genre,
        year: f.year,
        status: f.airing,
        sort: f.sort,
        page: target,
        origin: f.origin,
        availability: f.availability,
      },
    });
    if (mine !== this.requestId) return;

    this.loading.set(false);
    if (error || !data?.items) {
      console.error('anime-search:', error);
      this.error.set('No se pudieron cargar los animes.');
      return;
    }

    this.loadedOnce = true;
    this.addKnown(data.items);
    this.catalogIds.set(data.items.map(i => i.id));
    this.page.set(target);

    const more = data.hasNext && target < MAX_PAGE;
    this.knownLast.update(k => Math.max(k, target + (more ? 1 : 0)));
    if (!more) this.ended.set(true);
  }

  loadFeatured(): Promise<void> {
    return this.loadHomeList('featured');
  }

  loadRecent(): Promise<void> {
    return this.loadHomeList('recent');
  }

  loadMoreFeatured(): Promise<void> {
    return this.loadMoreHome('featured');
  }

  loadMoreRecent(): Promise<void> {
    return this.loadMoreHome('recent');
  }

  private async loadHomeList(kind: HomeKind): Promise<void> {
    const h = this.home[kind];
    if (h.ids().length || h.loading()) return;

    const mine = ++h.req;
    h.error.set('');
    h.page = 1;

    const cached = this.readCache(kind);
    if (cached) {
      this.addKnown(cached.rows);
      h.ids.set(cached.rows.map(r => r.id));
      h.hasMore.set(cached.hasNext && HOME_MAX_PAGE > 1);
      if (cached.age < HOME_FRESH_MS) return;
    } else {
      h.loading.set(true);
    }

    const { data, error } = await this.auth.supabase.functions.invoke<SearchResult>('anime-search', {
      body: HOME_BODY[kind],
    });
    if (mine !== h.req) return;

    h.loading.set(false);
    if (error || !data?.items) {
      console.error(`anime-search (${kind}):`, error);
      if (!cached) h.error.set('No se pudieron cargar los animes.');
      return;
    }

    const rows = data.items.map(toRow);
    this.addKnown(rows);
    if (h.page === 1) {
      h.ids.set(rows.map(r => r.id));
      h.hasMore.set(data.hasNext && HOME_MAX_PAGE > 1);
    }
    this.writeCache(kind, rows, data.hasNext);
  }

  private async loadMoreHome(kind: HomeKind): Promise<void> {
    const h = this.home[kind];
    if (h.loading() || h.moreLoading() || !h.hasMore() || !h.ids().length) return;

    const mine = h.req;
    const next = h.page + 1;
    h.moreLoading.set(true);
    h.error.set('');

    const { data, error } = await this.auth.supabase.functions.invoke<SearchResult>('anime-search', {
      body: { ...HOME_BODY[kind], page: next },
    });
    if (mine !== h.req) return;

    h.moreLoading.set(false);
    if (error || !data?.items) {
      console.error(`anime-search (${kind}, más):`, error);
      h.error.set('No se pudieron cargar más animes.');
      return;
    }

    const rows = data.items.map(toRow);
    this.addKnown(rows);
    h.ids.update(ids => {
      const seen = new Set(ids);
      return [...ids, ...rows.map(r => r.id).filter(id => !seen.has(id))];
    });
    h.page = next;
    h.hasMore.set(data.hasNext && next < HOME_MAX_PAGE);
  }

  private cacheKey(kind: HomeKind): string {
    return `${CACHE_PREFIX}:${kind}:${this.auth.userId() ?? 'guest'}`;
  }

  private readCache(kind: HomeKind): { rows: AnimeRow[]; age: number; hasNext: boolean } | null {
    try {
      const raw = JSON.parse(localStorage.getItem(this.cacheKey(kind)) ?? 'null');
      if (!raw || typeof raw.savedAt !== 'number' || !Array.isArray(raw.items)) return null;
      const age = Date.now() - raw.savedAt;
      if (age < 0 || age > HOME_STALE_MS) return null;
      const rows: AnimeRow[] = raw.items.filter(isAnimeRow);
      return rows.length ? { rows, age, hasNext: raw.hasNext !== false } : null;
    } catch {
      return null;
    }
  }

  private writeCache(kind: HomeKind, rows: AnimeRow[], hasNext: boolean): void {
    try {
      localStorage.setItem(
        this.cacheKey(kind),
        JSON.stringify({ savedAt: Date.now(), items: rows, hasNext })
      );
    } catch {
    }
  }

  private clearHomeCache(): void {
    try {
      (['featured', 'recent'] as HomeKind[]).forEach(k => localStorage.removeItem(this.cacheKey(k)));
    } catch {
    }
  }

  async detail(id: number): Promise<AnimeDetail | null> {
    const { data, error } = await this.auth.supabase.functions.invoke<AnimeDetail>('anime-detail', {
      body: { id },
    });
    if (error) {
      const body = await (error as any).context?.json?.().catch(() => null);
      console.error('anime-detail:', error.message, body);
    }
    if (error || !data || !data.id) return null;
    this.addKnown([{
      id: data.id,
      title: data.title,
      image_url: data.image_url,
      year: data.year,
      format: data.format,
      status: data.status,
      genres: data.genres,
    }]);
    return data;
  }

  async translateSynopsis(id: number): Promise<string | null> {
    const { data, error } = await this.auth.supabase.functions.invoke<{ synopsis_es: string | null }>(
      'anime-detail',
      { body: { id, translate: true } }
    );
    if (error) {
      console.error('anime-detail (traducción):', error);
      return null;
    }
    return data?.synopsis_es ?? null;
  }

  async reload(): Promise<void> {
    this.clearHomeCache();
    await this.resetFor(this.auth.userId());
  }

  private async onUserChange(uid: string | null): Promise<void> {
    const first = this.handledUid === undefined;
    if (!first && uid === this.handledUid) return;
    this.handledUid = uid;

    if (first) {
      await this.loadMarks(uid);
      return;
    }
    await this.resetFor(uid);
  }

  private async resetFor(uid: string | null): Promise<void> {
    const hadCatalog = this.loadedOnce;
    const hadFeatured = this.featuredIds().length > 0 || this.featuredLoading();
    const hadRecent = this.recentIds().length > 0 || this.recentLoading();

    for (const kind of ['featured', 'recent'] as HomeKind[]) {
      const h = this.home[kind];
      h.req++;
      h.page = 1;
      h.loading.set(false);
      h.moreLoading.set(false);
      h.hasMore.set(false);
      h.ids.set([]);
    }

    this.known.set(new Map());
    this.catalogIds.set([]);
    this.knownLast.set(1);
    this.ended.set(false);

    await this.loadMarks(uid);
    if (hadCatalog) await this.fetchPage(1);
    if (hadFeatured) await this.loadFeatured();
    if (hadRecent) await this.loadRecent();
  }

  private async loadMarks(uid: string | null): Promise<void> {
    if (!uid) {
      this.marks.set(new Map());
      return;
    }

    const { data, error } = await this.auth.supabase.rpc('get_my_list');

    if (this.auth.userId() !== uid) return;
    if (error || !data) {
      console.error('get_my_list:', error);
      this.error.set('No se pudo cargar tu lista.');
      return;
    }

    const marks = new Map<number, Mark>();
    const rows: AnimeRow[] = [];
    for (const r of data as ListRow[]) {
      marks.set(r.anime_id, { favorito: r.favorito, estado: r.estado });
      rows.push({
        id: r.anime_id,
        title: r.title,
        image_url: r.image_url,
        year: r.year,
        format: r.format,
        status: r.airing,
        genres: r.genres ?? [],
      });
    }
    this.marks.set(marks);
    this.addKnown(rows);
  }

  async toggleFavorito(id: number): Promise<void> {
    const m = this.markOf(id);
    await this.save(id, { favorito: !m.favorito, estado: m.estado });
  }

  async setStatus(id: number, estado: status | null): Promise<void> {
    const m = this.markOf(id);
    await this.save(id, { favorito: m.favorito, estado });
  }

  private async save(id: number, next: Mark): Promise<void> {
    const uid = this.auth.userId();
    if (!uid) return;

    const prev = this.marks().get(id);
    this.setMark(id, next);

    const { error } = await this.auth.supabase.from('user_anime').upsert(
      { user_id: uid, anime_id: id, ...next, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,anime_id' }
    );

    if (error) {
      console.error('user_anime upsert:', error);
      this.setMark(id, prev ?? null);
      this.error.set('No se pudo guardar el cambio.');
    }
  }

  private setMark(id: number, mark: Mark | null): void {
    this.marks.update(map => {
      const next = new Map(map);
      if (mark) next.set(id, mark);
      else next.delete(id);
      return next;
    });
  }
}