import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecentUsers } from '../services/recent-users';
import { DirectoryUser, UsersService } from '../services/users';
import { Pagination } from '../shared/pagination/pagination';

const PAGE_SIZE = 24;

@Component({
  selector: 'app-users-page',
  imports: [RouterLink, Pagination],
  templateUrl: './users-page.html',
  styleUrl: './users-page.css',
})
export class UsersPage {
  private users = inject(UsersService);
  private recent = inject(RecentUsers);

  query = signal('');
  sort = signal<'az' | 'new'>('az');
  page = signal(1);

  list = signal<DirectoryUser[]>([]);
  total = signal(0);
  loading = signal(true);
  error = signal('');

  lastPage = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  private requestId = 0;

  constructor() {
    effect(onCleanup => {
      const q = this.query().trim();
      const s = this.sort();
      const p = this.page();
      const t = setTimeout(() => void this.load(q, s, p), q ? 300 : 0);
      onCleanup(() => clearTimeout(t));
    });
  }

  private async load(q: string, s: 'az' | 'new', p: number): Promise<void> {
    const mine = ++this.requestId;
    this.loading.set(true);
    this.error.set('');

    const res = await this.users.directory(q, s, p);
    if (mine !== this.requestId) return;

    this.loading.set(false);
    if (!res) {
      this.error.set('No se pudo cargar la lista de usuarios.');
      return;
    }
    if (!res.users.length && p > 1) {
      this.page.set(1);
      return;
    }
    this.list.set(res.users);
    this.total.set(res.total);
  }

  onQuery(value: string): void {
    this.query.set(value);
    this.page.set(1);
  }

  onSort(value: string): void {
    this.sort.set(value === 'new' ? 'new' : 'az');
    this.page.set(1);
  }

  go(n: number): void {
    this.page.set(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  open(user: DirectoryUser): void {
    void this.recent.add({ username: user.username, avatar_url: user.avatar_url });
  }

  initial(name: string): string {
    return (name.charAt(0) || '?').toUpperCase();
  }

  since(iso: string): string {
    return new Date(iso).toLocaleDateString('es', { month: 'long', year: 'numeric' });
  }
}