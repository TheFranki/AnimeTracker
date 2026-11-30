import { Injectable, effect, inject, signal, untracked } from '@angular/core';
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
type MarkRow = { anime_id: number; favorito: boolean; estado: status | null };

@Injectable({ providedIn: 'root' })
export class animeService {
    private auth = inject(AuthService);
    private loadId = 0;

    readonly cards = signal<cardContent[]>([]);
    readonly loading = signal(true);
    readonly error = signal('');

    constructor() {
        effect(() => {
            const uid = this.auth.userId();
            untracked(() => void this.load(uid));
        });
    }

    private async load(uid: string | null): Promise<void> {
        const mine = ++this.loadId;
        this.loading.set(true);
        this.error.set('');
        const sb = this.auth.supabase;

        const { data: animes, error } = await sb.from('anime').select('id,title,image_url').order('id');
        if (mine !== this.loadId) return;
        if (error || !animes) {
            this.error.set('No se pudieron cargar los animes.');
            this.cards.set([]);
            this.loading.set(false);
            return;
        }

        const marks = new Map<number, MarkRow>();
        if (uid) {
            const { data } = await sb
                .from('user_anime')
                .select('anime_id,favorito,estado')
                .eq('user_id', uid);
            if (mine !== this.loadId) return;
            (data as MarkRow[] | null)?.forEach(r => marks.set(r.anime_id, r));
        }

        this.cards.set(
            (animes as AnimeRow[]).map(a => ({
                id: a.id,
                title: a.title,
                imageUrl: a.image_url,
                favorito: marks.get(a.id)?.favorito ?? false,
                estado: marks.get(a.id)?.estado ?? null,
            }))
        );
        this.loading.set(false);
    }

    async toggleFavorito(id: number): Promise<void> {
        const card = this.cards().find(c => c.id === id);
        if (card) await this.save(card, { favorito: !card.favorito, estado: card.estado });
    }

    async setStatus(id: number, estado: status | null): Promise<void> {
        const card = this.cards().find(c => c.id === id);
        if (card) await this.save(card, { favorito: card.favorito, estado });
    }

    private async save(prev: cardContent, next: { favorito: boolean; estado: status | null }): Promise<void> {
        const uid = this.auth.userId();
        if (!uid) return;
        this.cards.update(list => list.map(c => (c.id === prev.id ? { ...c, ...next } : c)));

        const { error } = await this.auth.supabase.from('user_anime').upsert(
            { user_id: uid, anime_id: prev.id, ...next, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,anime_id' }
        );

        if (error) {
            this.cards.update(list => list.map(c => (c.id === prev.id ? prev : c)));
            this.error.set('No se pudo guardar el cambio.');
        }
    }
}