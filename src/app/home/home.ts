import { CommonModule } from '@angular/common';
import { Component, computed, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { animeService, status } from '../services/anime';
import { AnimeCard } from '../services/anime-card/anime-card';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, FormsModule, AnimeCard],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home {
  private anime = inject(animeService);

  titulo = 'AniList';
  search = signal('');

  cardsFilter = computed(() => {
    const search = this.search().toLowerCase().trim();
    return this.anime.cards().filter(card => card.title.toLowerCase().includes(search)
    );
  });
}
