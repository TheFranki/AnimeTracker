import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth';
import { UserHit } from './users';

const MAX = 8;

const isValid = (u: any): u is UserHit =>
  !!u &&
  typeof u.username === 'string' &&
  /^[A-Za-z0-9_]{3,20}$/.test(u.username) &&
  (u.avatar_url === null || (typeof u.avatar_url === 'string' && u.avatar_url.startsWith('https://')));

@Injectable({ providedIn: 'root' })
export class RecentUsers {
  private auth = inject(AuthService);

  readonly list = signal<UserHit[]>([]);

  constructor() {
    effect(() => {
      const uid = this.auth.userId();
      untracked(() => this.load(uid));
    });
  }

  private key(): string | null {
    const uid = this.auth.userId();
    return uid ? `recent-users:${uid}` : null;
  }

  private load(uid: string | null): void {
    if (!uid) {
      this.list.set([]);
      return;
    }
    try {
      const raw = JSON.parse(localStorage.getItem(`recent-users:${uid}`) ?? '[]');
      this.list.set(Array.isArray(raw) ? raw.filter(isValid).slice(0, MAX) : []);
    } catch {
      this.list.set([]);
    }
  }

  private save(): void {
    const key = this.key();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(this.list()));
    } catch {
    }
  }

  add(user: UserHit): void {
    if (!this.key()) return;
    const rest = this.list().filter(u => u.username.toLowerCase() !== user.username.toLowerCase());
    this.list.set([user, ...rest].slice(0, MAX));
    this.save();
  }

  remove(username: string): void {
    this.list.set(this.list().filter(u => u.username !== username));
    this.save();
  }

  clear(): void {
    this.list.set([]);
    this.save();
  }
}