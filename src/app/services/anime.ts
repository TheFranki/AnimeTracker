import { Injectable, signal } from '@angular/core';

export type status = 'Pendientes' | 'Finalizados' | 'Próximamente';

export type cardContent = {
    id: number;
    title: string;
    imageUrl: string;
    favorito: boolean;
    estado: status | null;
}

const initial: cardContent[] = [
    {
        id: 1,
        title: 'One Piece',
        imageUrl: '/197.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 2,
        title: 'Dungeon ni Deai wo Motomeru no wa Machigatteiru Darou ka V: Houjou no Megami-hen',
        imageUrl: '/287.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 3,
        title: 'Kowloon Generic Romance',
        imageUrl: '/830.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 4,
        title: 'Tougen Anki',
        imageUrl: '/2134.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 5,
        title: 'Jashin-chan Dropkick',
        imageUrl: '/2486.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 6,
        title: 'Enen no Shouboutai: San no Shou Part 2',
        imageUrl: '/3512.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 7,
        title: '86: Eighty-Six',
        imageUrl: '/3555.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 8,
        title: 'Koori no Jouheki',
        imageUrl: '/3918.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 9,
        title: 'Otaku ni Yasashii Gal wa Inai!?',
        imageUrl: '/3966.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 10,
        title: 'Seihantai na Kimi to Boku 2nd Season',
        imageUrl: '/4396.jpg',
        favorito: false,
        estado: null
    },
    {
        id: 11,
        title: 'Toumei na Yoru ni Kakeru Kimi to, Me ni Mienai Koi wo Shita',
        imageUrl: '/4468.jpg',
        favorito: false,
        estado: null
    }
]

const key = 'anime-state';

@Injectable({ providedIn: 'root' })
export class animeService {
    readonly cards = signal<cardContent[]>(this.load());
    toggleFavorito(id: number): void {
        this.update(id, c => ({ ...c, favorito: !c.favorito }));
    }

    setStatus(id: number, estado: status | null): void {
        this.update(id, c => ({ ...c, estado }));
    }
    private update(id: number, fn: (c: cardContent) => cardContent): void {
        this.cards.update(list => list.map(c => (c.id === id ? fn(c) : c)));
        this.save();
    }
    private save(): void {
        const state = Object.fromEntries(
            this.cards().map(c => [c.id, { favorito: c.favorito, estado: c.estado }])
        );
        try {
            localStorage.setItem(key, JSON.stringify(state));
        } catch {
        }
    }
    private load(): cardContent[] {
        try {
            const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
            return initial.map(c => ({ ...c, ...(saved[c.id] ?? {}) }));
        } catch {
            return initial;
        }
    }
  }