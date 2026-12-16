
import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth';
import { cardContent, status } from './anime';

export type UserHit = {
    username: string;
    avatar_url: string | null;
};

export type PublicProfile = {
    username: string;
    bio: string;
    avatar_url: string | null;
    banner_url: string | null;
    created_at: string;
    is_self: boolean;
};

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

export type DirectoryUser = {
    username: string;
    avatar_url: string | null;
    bio: string;
    created_at: string;
};

export type DirectoryPage = { users: DirectoryUser[]; total: number };

@Injectable({ providedIn: 'root' })

export class UsersService {

    private auth = inject(AuthService);
    async search(query: string): Promise<UserHit[]> {
        const q = query.trim();
        if (q.length < 2) return [];
        const { data, error } = await this.auth.supabase.rpc(
            'search_users',
            { p_query: q }
        );
        if (error) {
            console.error('search_users:', error);
            return [];
        }
        return (data as UserHit[] | null) ?? [];
    }

    async profile(username: string): Promise<PublicProfile | null> {
        const { data, error } = await this.auth.supabase.rpc(
            'get_public_profile',
            { p_username: username }
        );
        if (error) {
            console.error('get_public_profile:', error);
            return null;
        }
        return (data as PublicProfile[] | null)?.[0] ?? null;
    }

    async list(username: string): Promise<cardContent[]> {
        const { data, error } = await this.auth.supabase.rpc('get_public_list', { p_username: username });
        if (error) {
            console.error('get_public_list:', error);
            return [];
        }
        return ((data as ListRow[] | null) ?? []).map(r => ({
            id: r.anime_id,
            title: r.title,
            imageUrl: r.image_url,
            favorito: r.favorito,
            estado: r.estado,
            year: r.year,
            format: r.format,
            airing: r.airing,
            genres: r.genres ?? [],
        }));
    }

    async directory(query: string, sort: 'az' | 'new', page: number): Promise<DirectoryPage | null> {
        const { data, error } = await this.auth.supabase.rpc('list_users', {
            p_query: query.trim(),
            p_sort: sort,
            p_page: page,
        });
        if (error) {
            console.error('list_users:', error);
            return null;
        }
        const rows = (data as Array<DirectoryUser & { total: number }> | null) ?? [];
        return {
            users: rows.map(({ total: _t, ...user }) => user),
            total: Number(rows[0]?.total ?? 0),
        };
    }
}
