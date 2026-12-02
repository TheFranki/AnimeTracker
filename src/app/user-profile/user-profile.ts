import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { cardContent } from '../services/anime';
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

  profile = signal<PublicProfile | null>(null);
  cards = signal<cardContent[]>([]);
  loading = signal(true);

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
    this.cards.set([]);
    await this.auth.ready;

    const found = await this.users.profile(username);

    if (found?.is_self) {
      await this.router.navigate(['/profile'], { replaceUrl: true });
      return;
    }

    if (found) {
      this.profile.set(found);
      this.cards.set(await this.users.list(found.username));
    }
    this.loading.set(false);
  }
}