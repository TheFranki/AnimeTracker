import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { UserHit } from './users';

const MAX = 8;
const REFRESH_MS = 20_000;

@Injectable({ providedIn: 'root' })
export class RecentUsers {
  private auth = inject(AuthService);

  readonly list = signal<UserHit[]>([]);

  private loadId = 0;
  private lastLoad = 0;

  constructor() {
    effect(() => {
      const uid = this.auth.userId();
      untracked(() => void this.load(uid));
    });
  }

  private async load(uid: string | null): Promise<void> {
    const mine = ++this.loadId;
    if (!uid) {
      this.list.set([]);
      return;
    }

    const { data, error } = await this.auth.supabase.rpc('get_recent_users');
    if (mine !== this.loadId) return;
    if (error) {
      console.error('get_recent_users:', error);
      return;
    }
    this.lastLoad = Date.now();
    this.list.set(((data as UserHit[] | null) ?? []).slice(0, MAX));
  }

  async refresh(): Promise<void> {
    if (Date.now() - this.lastLoad < REFRESH_MS) return;
    await this.load(this.auth.userId());
  }

  async add(user: UserHit): Promise<void> {
    if (!this.auth.userId()) return;
    const rest = this.list().filter(u => u.username.toLowerCase() !== user.username.toLowerCase());
    this.list.set([user, ...rest].slice(0, MAX));

    const { error } = await this.auth.supabase.rpc('add_recent_user', { p_username: user.username });
    if (error) console.error('add_recent_user:', error);
  }

  async remove(username: string): Promise<void> {
    const prev = this.list();
    this.list.set(prev.filter(u => u.username !== username));

    const { error } = await this.auth.supabase.rpc('remove_recent_user', { p_username: username });
    if (error) {
      console.error('remove_recent_user:', error);
      this.list.set(prev);
    }
  }

  async clear(): Promise<void> {
    const prev = this.list();
    this.list.set([]);

    const { error } = await this.auth.supabase.rpc('clear_recent_users');
    if (error) {
      console.error('clear_recent_users:', error);
      this.list.set(prev);
    }
  }
}