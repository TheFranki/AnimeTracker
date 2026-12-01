import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';

export type status = 'Pendientes' | 'Finalizados' | 'Próximamente';

export type cardContent = {
    id: number;
    title: string;
    imageUrl: string;
    favorito: boolean;
    estado: status | null;
};

type AnimeRow = { id: number; title: string; image_url: string };
type Mark = { favorito: boolean; estado: status | null };
type SearchResult = { items: AnimeRow[]; hasNext: boolean };
type MarkRow = Mark & { anime_id: number; anime: AnimeRow | null };

@Injectable({ providedIn: 'root' })
export class animeService {
    private auth = inject(AuthService);

    private known = signal<Map<number, AnimeRow>>(new Map());
    private marks = signal<Map<number, Mark>>(new Map());
    private catalogIds = signal<number[]>([]);

    readonly loading = signal(false);
    readonly error = signal('');
    readonly hasMore = signal(false);

    private query = '';
    private page = 0;
    private requestId = 0;

    readonly cards = computed(() =>
        this.catalogIds()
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
    reload(): Promise<void> {
        return this.onUserChange(this.auth.userId());
    }

    private async onUserChange(uid: string | null): Promise<void> {
        const hadCatalog = this.page > 0;
        this.known.set(new Map());
        this.catalogIds.set([]);
        this.hasMore.set(false);
        this.page = 0;
        await this.loadMarks(uid);
        if (hadCatalog) await this.fetchPage();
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
        };
    }

    private addKnown(rows: AnimeRow[]): void {
        this.known.update(map => {
            const next = new Map(map);
            rows.forEach(r => next.set(r.id, r));
            return next;
        });
    }

    async search(query: string): Promise<void> {
        const q = query.trim();
        if (q === this.query && this.page > 0) return;
        this.query = q;
        this.page = 0;
        this.catalogIds.set([]);
        this.hasMore.set(false);
        await this.fetchPage();
    }

    async loadMore(): Promise<void> {
        if (this.loading() || !this.hasMore()) return;
        await this.fetchPage();
    }

    private async fetchPage(): Promise<void> {
        const mine = ++this.requestId;
        this.loading.set(true);
        this.error.set('');

        const { data, error } = await this.auth.supabase.functions.invoke<SearchResult>('anime-search', {
            body: { search: this.query, page: this.page + 1 },
        });
        if (mine !== this.requestId) return;

        this.loading.set(false);
        if (error || !data?.items) {
            console.error('anime-search:', error);
            this.error.set('No se pudieron cargar los animes.');
            return;
        }

        this.page += 1;
        this.addKnown(data.items);
        this.catalogIds.update(ids => {
            const seen = new Set(ids);
            return [...ids, ...data.items.map(i => i.id).filter(id => !seen.has(id))];
        });
        this.hasMore.set(data.hasNext);
    }

    private async loadMarks(uid: string | null): Promise<void> {
        if (!uid) {
            this.marks.set(new Map());
            return;
        }

        const { data, error } = await this.auth.supabase
            .from('user_anime')
            .select('anime_id,favorito,estado,anime(id,title,image_url)')
            .eq('user_id', uid);

        if (this.auth.userId() !== uid) return;
        if (error || !data) {
            console.error('user_anime select:', error);
            return;
        }

        const marks = new Map<number, Mark>();
        const rows: AnimeRow[] = [];
        for (const r of data as unknown as MarkRow[]) {
            marks.set(r.anime_id, { favorito: r.favorito, estado: r.estado });
            if (r.anime) rows.push(r.anime);
        }
        this.marks.set(marks);
        this.addKnown(rows);
    }

    async toggleFavorito(id: number): Promise<void> {
        const m = this.marks().get(id) ?? { favorito: false, estado: null };
        await this.save(id, { favorito: !m.favorito, estado: m.estado });
    }

    async setStatus(id: number, estado: status | null): Promise<void> {
        const m = this.marks().get(id) ?? { favorito: false, estado: null };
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