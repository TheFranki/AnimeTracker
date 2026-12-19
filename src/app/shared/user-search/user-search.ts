import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecentUsers } from '../../services/recent-users';
import { UserHit, UsersService } from '../../services/users';
import { cleanSearch } from '../../services/text-guard';

@Component({
  selector: 'app-user-search',
  imports: [RouterLink],
  templateUrl: './user-search.html',
  styleUrl: './user-search.css',
})
export class UserSearch {
  private users = inject(UsersService);
  private recentUsers = inject(RecentUsers);
  private host = inject(ElementRef<HTMLElement>);

  recent = this.recentUsers.list;

  query = signal('');
  results = signal<UserHit[]>([]);
  searching = signal(false);
  open = signal(false);

  private timer?: ReturnType<typeof setTimeout>;
  private requestId = 0;

  onInput(value: string): void {
    this.query.set(value);
    clearTimeout(this.timer);

    const q = cleanSearch(value);
    if (q.length < 2) {
      this.requestId++;
      this.results.set([]);
      this.searching.set(false);
      return;
    }

    this.open.set(true);
    this.searching.set(true);
    this.timer = setTimeout(() => void this.run(q), 300);
  }

  private async run(q: string): Promise<void> {
    const mine = ++this.requestId;
    const found = await this.users.search(q);
    if (mine !== this.requestId) return;
    this.results.set(found);
    this.searching.set(false);
  }

  pick(user: UserHit): void {
    this.recentUsers.add({ username: user.username, avatar_url: user.avatar_url ?? null });
    this.query.set('');
    this.results.set([]);
    this.open.set(false);
  }

  removeRecent(username: string, event: Event): void {
    event.stopPropagation();
    this.recentUsers.remove(username);
  }

  clearRecent(event: Event): void {
    event.stopPropagation();
    this.recentUsers.clear();
  }

  initial(name: string): string {
    return (name.charAt(0) || '?').toUpperCase();
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: Event): void {
    if (!this.host.nativeElement.contains(event.target)) this.open.set(false);
  }

  onFocus(): void {
    this.open.set(true);
    void this.recentUsers.refresh();
  }
}