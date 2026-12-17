import { Injectable, effect, inject, untracked } from '@angular/core';
import { animeService } from '../anime';
import { AuthService } from '../auth';
import { ProfileService } from '../profile';
import { Toast } from '../toast';

const SEQUENCE = [
  'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft',
  'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft',
  'z', 'x',
];
const KEY_GAP_MS = 3000;
const TAP_COUNT = 7;
const TAP_WINDOW_MS = 4000;

@Injectable({ providedIn: 'root' })
export class SecretUnlock {
  private auth = inject(AuthService);
  private profile = inject(ProfileService);
  private anime = inject(animeService);
  private toast = inject(Toast);

  private index = 0;
  private lastKey = 0;
  private taps: number[] = [];
  private busy = false;
  private listening = false;

  private readonly onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const now = Date.now();
    if (now - this.lastKey > KEY_GAP_MS) this.index = 0;
    this.lastKey = now;

    if (key === SEQUENCE[this.index]) {
      this.index++;
      if (this.index === SEQUENCE.length) {
        this.index = 0;
        void this.toggle();
      }
    } else {
      this.index = key === SEQUENCE[0] ? 1 : 0;
    }
  };

  private readonly onClick = (e: MouseEvent) => {
    const target = e.target as Element | null;
    if (!target?.closest?.('[data-secret-tap]')) return;

    const now = Date.now();
    this.taps = [...this.taps.filter(t => now - t < TAP_WINDOW_MS), now];
    if (this.taps.length >= TAP_COUNT) {
      this.taps = [];
      void this.toggle();
    }
  };

  constructor() {
    effect(() => {
      const active = !!this.auth.session();
      untracked(() => (active ? this.listen() : this.unlisten()));
    });
  }

  private listen(): void {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('click', this.onClick);
  }

  private unlisten(): void {
    if (!this.listening) return;
    this.listening = false;
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('click', this.onClick);
    this.index = 0;
    this.taps = [];
  }

  private async toggle(): Promise<void> {
    if (this.busy || !this.auth.session()) return;
    this.busy = true;
    const next = await this.profile.setAdult(!this.profile.showAdult());
    this.busy = false;

    if (next === null) return;

    await this.anime.reload();
    this.toast.show(next ? 'Modo +18 activado' : 'Modo +18 desactivado');
  }
}