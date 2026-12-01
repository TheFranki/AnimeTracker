import { Component, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnimeDetail, animeService, status } from '../services/anime';
import { AuthService } from '../services/auth';
import { FORMAT_LABEL, GENRE_LABEL, SEASON_LABEL, STATUS_LABEL } from '../services/anime-labels';

@Component({
  selector: 'app-anime-detail',
  imports: [RouterLink],
  templateUrl: './anime-detail.html',
  styleUrl: './anime-detail.css',
})
export class AnimeDetailPage {
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private title = inject(Title);
  readonly anime = inject(animeService);

  readonly estados: status[] = ['Pendientes', 'Finalizados', 'Próximamente'];

  detail = signal<AnimeDetail | null>(null);
  loading = signal(true);

  loggedIn = computed(() => !!this.auth.session());
  homeLink = computed(() => (this.loggedIn() ? '/homelogin' : '/home'));

  facts = computed<Array<[string, string]>>(() => {
    const d = this.detail();
    if (!d) return [];
    const rows: Array<[string, string]> = [];
    if (d.format) rows.push(['Tipo', FORMAT_LABEL[d.format] ?? d.format]);
    if (d.status) rows.push(['Emisión', STATUS_LABEL[d.status] ?? d.status]);
    if (d.year) rows.push(['Año', String(d.year)]);
    if (d.season) rows.push(['Temporada', SEASON_LABEL[d.season] ?? d.season]);
    if (d.episodes) rows.push(['Episodios', String(d.episodes)]);
    if (d.duration) rows.push(['Duración', `${d.duration} min`]);
    if (d.score) rows.push(['Puntuación', `${(d.score / 10).toFixed(1)} / 10`]);
    if (d.studios.length) rows.push(['Estudio', d.studios.join(', ')]);
    return rows;
  });

  genres = computed(() => (this.detail()?.genres ?? []).map(g => GENRE_LABEL[g] ?? g));

  constructor() {
    this.route.paramMap.subscribe(p => void this.load(Number(p.get('id'))));
  }

  private async load(id: number): Promise<void> {
    this.loading.set(true);
    this.detail.set(null);
    await this.auth.ready;
    const d = Number.isInteger(id) && id > 0 ? await this.anime.detail(id) : null;
    this.detail.set(d);
    this.loading.set(false);
    if (d) this.title.setTitle(`${d.title} · AnimeTracker`);
  }

  setEstado(id: number, value: string): void {
    void this.anime.setStatus(id, (value || null) as status | null);
  }
}