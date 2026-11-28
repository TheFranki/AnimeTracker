import { CommonModule } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

type CardContent = {
  id: number;
  title: string;
  imageUrl: string;
  favorito: boolean;
  estado: 'Pendientes' | 'Finalizados' | 'Próximamente' | null;
};

@Component({
  imports: [CommonModule,RouterLink, MatIconModule, FormsModule],
  selector: 'app-homelogin',
  styleUrl: './homelogin.css',
  templateUrl: './homelogin.html',
})
export class Homelogin {
  titulo = 'AniList';

  profileImage = '/descarga.jpg';
  profileName = 'Mi perfil';

  menuAbierto: number | null = null;

  search = signal('');

  cards = signal<CardContent[]>([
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
  ]);

  cardsFiltradas = computed(() => {
    const busqueda = this.search().toLowerCase().trim();
    return this.cards().filter(card => card.title.toLowerCase().includes(busqueda)
    );
  });

  toggleMenu(id: number): void {
    this.menuAbierto = this.menuAbierto === id ? null : id;
  }

  toggleFavorito(id: number): void {
    this.cards.update(cards =>
      cards.map(card =>
        card.id === id
          ? { ...card, favorito: !card.favorito }
          : card
      )
    );
  }

  agregarEstado(
    id: number,
    estado: 'Pendientes' | 'Finalizados' | 'Próximamente'
  ): void {
    this.cards.update(cards =>
      cards.map(card =>
        card.id === id
          ? { ...card, estado }
          : card
      )
    );

    this.menuAbierto = null;
  }

}
