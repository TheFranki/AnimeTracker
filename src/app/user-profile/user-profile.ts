import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { animeService, cardContent, status } from '../services/anime';
import { AuthService } from '../services/auth';
import { PublicProfile, UsersService } from '../services/users';
import { Collection } from '../shared/collection/collection';
import { ProfileCard } from '../shared/profile-card/profile-card';
import { UserSearch } from '../shared/user-search/user-search';

@Component({
  selector: 'app-user-profile',
  imports: [RouterLink, Collection, ProfileCard, UserSearch],
  templateUrl: './user-profile.html',
  styleUrl: './user-profile.css',
})
export class UserProfilePage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);
  private users = inject(UsersService);
  private anime = inject(animeService);

  profile = signal<PublicProfile | null>(null);
  theirs = signal<cardContent[]>([]);
  loading = signal(true);

  cards = computed<cardContent[]>(() =>
    this.theirs().map(t => {
      const mine = this.anime.markOf(t.id);
      return {
        ...t,
        favorito: mine.favorito,
        estado: mine.estado,
        other: { favorito: t.favorito, estado: t.estado },
      };
    })
  );

  mineCount = computed(() => this.anime.mine().length);

  memberSince = computed(() => {
    const p = this.profile();
    if (!p) return '';
    const date = new Date(p.created_at).toLocaleDateString('es', { month: 'long', year: 'numeric' });
    return `Miembro desde ${date}`;
  });

  constructor() {
    this.route.paramMap.subscribe(p => void this.load(p.get('username') ?? ''));
  }

  private async load(username: string): Promise<void> {
    this.loading.set(true);
    this.profile.set(null);
    this.theirs.set([]);
    await this.auth.ready;

    const found = await this.users.profile(username);

    if (found?.is_self) {
      await this.router.navigate(['/profile'], { replaceUrl: true });
      return;
    }

    if (found) {
      const list = await this.users.list(found.username);
      this.anime.remember(list);
      this.profile.set(found);
      this.theirs.set(list);
    }
    this.loading.set(false);
  }

  toggleFavorito(id: number): void {
    void this.anime.toggleFavorito(id);
  }

  addStatus(id: number, estado: status | null): void {
    void this.anime.setStatus(id, estado);
  }
}