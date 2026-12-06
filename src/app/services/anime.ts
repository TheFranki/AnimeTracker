import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';

export type status = 'Viendo' | 'Pendientes' | 'Pausa' | 'Finalizados' | 'Próximamente';

export const ESTADOS: status[] = ['Viendo', 'Pendientes', 'Pausa', 'Finalizados', 'Próximamente'];

export type Filters = {
    search: string;
    format: string;
    genre: string;
    year: string;
    airing: string;
    sort: string;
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

type AnimeRow = {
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

@Injectable({ providedIn: 'root' })
export class animeService {
    private auth = inject(AuthService);

    private known = signal<Map<number, AnimeRow>>(new Map());
    private marks = signal<Map<number, Mark>>(new Map());
    private catalogIds = signal<number[]>([]);
    private featuredIds = signal<number[]>([]);
    private featuredRequest = 0;
    private recentIds = signal<number[]>([]);
    private recentRequest = 0;

    readonly loading = signal(false);
    readonly error = signal('');
    readonly featuredLoading = signal(false);
    readonly featuredError = signal('');
    readonly page = signal(1);
    readonly knownLast = signal(1);
    readonly ended = signal(false);
    readonly recentLoading = signal(false);
    readonly recentError = signal('');

    private filters: Filters = { search: '', format: '', genre: '', year: '', airing: '', sort: '' };
    private filterKey = '';
    private loadedOnce = false;
    private requestId = 0;

    readonly cards = computed(() =>
        this.catalogIds()
            .map(id => this.toCard(id))
            .filter((c): c is cardContent => !!c)
    );

    readonly featured = computed(() =>
        this.featuredIds()
            .slice(0, 20)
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

    readonly recent = computed(() =>
        this.recentIds()
            .slice(0, 20)
            .map(id => this.toCard(id))
            .filter((c): c is cardContent => !!c)
    );

    constructor() {
        effect(() => {
            const uid = this.auth.userId();
            untracked(() => void this.onUserChange(uid));
        });
    }

    markOf(id: number): Mark {
        return this.marks().get(id) ?? { favorito: false, estado: null };
    }

    private toCard(id: number): cardContent | null {
        const row = this.known().get(id);
        if (!row) return null;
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

    async loadFeatured(): Promise<void> {
        if (this.featuredIds().length || this.featuredLoading()) return;
        const mine = ++this.featuredRequest;
        this.featuredLoading.set(true);
        this.featuredError.set('');

        const { data, error } = await this.auth.supabase.functions.invoke<SearchResult>('anime-search', {
            body: { status: 'RELEASING', origin: 'JP', minDuration: 10, page: 1 },
        });
        if (mine !== this.featuredRequest) return;

        this.featuredLoading.set(false);
        if (error || !data?.items) {
            console.error('anime-search (en emisión):', error);
            this.featuredError.set('No se pudieron cargar los animes.');
            return;
        }
        this.addKnown(data.items);
        this.featuredIds.set(data.items.map(i => i.id));
    }

    async loadRecent(): Promise<void> {
        if (this.recentIds().length || this.recentLoading()) return;
        const mine = ++this.recentRequest;
        this.recentLoading.set(true);
        this.recentError.set('');

        const { data, error } = await this.auth.supabase.functions.invoke<SearchResult>('anime-search', {
            body: { endedDays: 120, origin: 'JP', minDuration: 10, minEpisodes: 4, page: 1 },
        });
        if (mine !== this.recentRequest) return;

        this.recentLoading.set(false);
        if (error || !data?.items) {
            console.error('anime-search (terminados):', error);
            this.recentError.set('No se pudieron cargar los animes.');
            return;
        }
        this.addKnown(data.items);
        this.recentIds.set(data.items.map(i => i.id));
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

    reload(): Promise<void> {
        return this.onUserChange(this.auth.userId());
    }

    private async onUserChange(uid: string | null): Promise<void> {
        const hadCatalog = this.loadedOnce;
        const hadFeatured = this.featuredIds().length > 0 || this.featuredLoading();
        const hadRecent = this.recentIds().length > 0 || this.recentLoading();

        this.featuredRequest++;
        this.featuredLoading.set(false);
        this.featuredIds.set([]);

        this.recentRequest++;
        this.recentLoading.set(false);
        this.recentIds.set([]);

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
        this.setMark(id, next);   // se ve al instante; se revierte si falla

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


    async translateSynopsis(id: number): Promise<string | null> {
        const { data, error } =
            await this.auth.supabase.functions.invoke<{
                synopsis_es?: string;
            }>('anime-detail', {
                body: {
                    id,
                    translate: true
                },
            });

        if (error) {
            console.error('Error traduciendo sinopsis:', error);
            return null;
        }

        return data?.synopsis_es ?? null;
    }

}