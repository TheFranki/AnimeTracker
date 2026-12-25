import { Component, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnimeDetail, AnimeRow, ESTADOS, animeService, status } from '../services/anime';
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

  readonly estados: status[] = ESTADOS;

  animeId = signal(0);

  detail = signal<AnimeDetail | null>(null);
  loading = signal(true);
  failed = signal(false);

  expanded = signal(false);
  translating = signal(false);
  showOriginal = signal(false);

  coverReady = signal(false);
  bgReady = signal(false);

  private preview = computed(() => this.anime.peek(this.animeId()));
  hero = computed<AnimeRow | null>(() => this.detail() ?? this.preview());

  loggedIn = computed(() => !!this.auth.session());
  homeLink = computed(() => (this.loggedIn() ? '/homelogin' : '/home'));

  statusLabel = computed(() => {
    const s = this.hero()?.status;
    return s ? (STATUS_LABEL[s] ?? s) : '';
  });

  subtitle = computed(() => {
    const h = this.hero();
    if (!h) return '';
    const episodes = this.detail()?.episodes;
    return [
      h.year,
      h.format ? (FORMAT_LABEL[h.format] ?? h.format) : null,
      episodes ? `${episodes} episodios` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  });

  facts = computed<Array<[string, string]>>(() => {
    const d = this.detail();
    if (!d) return [];
    const rows: Array<[string, string]> = [];
    if (d.format) rows.push(['Tipo', FORMAT_LABEL[d.format] ?? d.format]);
    if (d.status) rows.push(['Emisión', STATUS_LABEL[d.status] ?? d.status]);
    if (d.year) rows.push(['Año', String(d.year)]);
    if (d.season) rows.push(['Temporada', SEASON_LABEL[d.season] ?? d.season]);
    if (d.episodes) rows.push(['Episodios', String(d.episodes)]);
    if (d.duration) rows.push(['Duración', `${d.duration} min por episodio`]);
    if (d.studios.length) rows.push(['Estudio', d.studios.join(', ')]);
    return rows;
  });

  genres = computed(() => (this.hero()?.genres ?? []).map(g => GENRE_LABEL[g] ?? g));

  synopsisText = computed(() => {
    const d = this.detail();
    if (!d) return '';
    return !this.showOriginal() && d.synopsis_es ? d.synopsis_es : (d.synopsis ?? '');
  });

  longSynopsis = computed(() => this.synopsisText().length > 450);

  readonly skChips = [0, 1, 2];
  readonly skLines = [0, 1, 2, 3, 4];
  readonly skFacts = [0, 1, 2, 3, 4];

  constructor() {
    this.route.paramMap.subscribe(p => void this.load(Number(p.get('id'))));
  }

  private async load(id: number): Promise<void> {
    this.animeId.set(id);
    this.detail.set(null);
    this.loading.set(true);
    this.failed.set(false);
    this.expanded.set(false);
    this.showOriginal.set(false);
    this.coverReady.set(false);
    this.bgReady.set(false);

    await this.auth.ready;
    const d = Number.isInteger(id) && id > 0 ? await this.anime.detail(id) : null;
    if (this.animeId() !== id) return; 

    this.detail.set(d);
    this.loading.set(false);
    this.failed.set(!d);

    if (d) {
      this.title.setTitle(`${d.title} · Otakumi`);
      if (d.synopsis && !d.synopsis_es) void this.translate(d.id);
    }
  }

  private async translate(id: number): Promise<void> {
    this.translating.set(true);
    const es = await this.anime.translateSynopsis(id);
    this.translating.set(false);
    const d = this.detail();
    if (es && d?.id === id) this.detail.set({ ...d, synopsis_es: es });
  }

  setEstado(id: number, value: string): void {
    void this.anime.setStatus(id, (value || null) as status | null);
  }
}