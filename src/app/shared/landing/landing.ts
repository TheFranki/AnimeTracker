import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { animeService, status } from '../../services/anime';
import { AnimeCard } from '../../services/anime-card/anime-card';
import { Hero } from '../hero/hero';
import { SiteFooter } from '../site-footer/site-footer';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, AnimeCard, Hero, SiteFooter],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {
  private anime = inject(animeService);

  interactive = input(false);

  titulo = 'My Anime Tracker';

  featured = this.anime.featured;
  loading = this.anime.featuredLoading;
  error = this.anime.featuredError;

  recent = this.anime.recent;
  recentLoading = this.anime.recentLoading;
  recentError = this.anime.recentError;

  constructor() {
    void this.anime.loadFeatured();
    void this.anime.loadRecent();
  }

  toggleFavorito(id: number): void {
    void this.anime.toggleFavorito(id);
  }

  addStatus(id: number, estado: status | null): void {
    void this.anime.setStatus(id, estado);
  }
}