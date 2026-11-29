import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { animeService, status } from '../services/anime';
import { AnimeCard } from '../services/anime-card/anime-card';
import { ProfileService } from '../services/profile';

@Component({
  imports: [CommonModule, RouterLink, FormsModule, AnimeCard],
  selector: 'app-homelogin',
  styleUrl: './homelogin.css',
  templateUrl: './homelogin.html',
})
export class Homelogin {
  private anime = inject(animeService);
  private profile = inject(ProfileService);

  titulo = 'AniList';

  profileImage = computed(() => this.profile.avatar());
  profileName = computed(() => this.profile.name());
  initial = computed(() => (this.profile.name().trim().charAt(0) || '?').toUpperCase());
  search = signal('');

  toggleFavorito(id: number): void {
    this.anime.toggleFavorito(id);
  }

  addStatus(id: number, estado: status | null): void {
    this.anime.setStatus(id, estado);
  }

  cardsFilter = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.anime.cards().filter(c => c.title.toLowerCase().includes(q));
  });
}