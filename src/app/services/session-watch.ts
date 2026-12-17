import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth';
import { markActivity, readActivity } from './activity';


const IDLE_WARN_MS = 15 * 60 * 1000;

const WARN_SECONDS = 60;

const MAX_SESSION_MS = 7 * 24 * 60 * 60 * 1000;

const WRITE_EVERY_MS = 5_000;
const CHECK_EVERY_MS = 1_000;
const EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'];

@Injectable({ providedIn: 'root' })
export class SessionWatch {
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly countdown = signal<number | null>(null);

  private timer?: ReturnType<typeof setInterval>;
  private lastWrite = 0;
  private running = false;
  private ending = false;

  private readonly onActivity = () => this.touch();
  private readonly onVisible = () => {
    if (!document.hidden) this.check();
  };

  constructor() {
    effect(() => {
      const active = !!this.auth.session() && !this.auth.recovery();
      untracked(() => (active ? this.start() : this.stop()));
    });
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    this.ending = false;

    EVENTS.forEach(e => window.addEventListener(e, this.onActivity, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', this.onVisible);

    if (!readActivity()) markActivity();
    this.timer = setInterval(() => this.check(), CHECK_EVERY_MS);
    this.check();
  }

  private stop(): void {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.timer);
    EVENTS.forEach(e => window.removeEventListener(e, this.onActivity, { capture: true }));
    document.removeEventListener('visibilitychange', this.onVisible);
    this.countdown.set(null);
  }

  private touch(): void {
    if (this.countdown() !== null) return;
    const now = Date.now();
    if (now - this.lastWrite < WRITE_EVERY_MS) return;
    this.lastWrite = now;
    markActivity();
  }

  private check(): void {
    if (this.ending) return;
    const session = this.auth.session();
    if (!session) return;

    const now = Date.now();

    const started = Date.parse(session.user.last_sign_in_at ?? '');
    if (Number.isFinite(started) && now - started > MAX_SESSION_MS) {
      void this.logout('age');
      return;
    }

    let last = readActivity();
    if (!last) {
      markActivity();
      last = now;
    }
    if (last > now) last = now;

    const idle = now - last;
    const limit = IDLE_WARN_MS + WARN_SECONDS * 1000;

    if (idle >= limit) {
      void this.logout('idle');
    } else if (idle >= IDLE_WARN_MS) {
      this.countdown.set(Math.ceil((limit - idle) / 1000));
    } else if (this.countdown() !== null) {
      this.countdown.set(null);
    }
  }

  stay(): void {
    markActivity();
    this.lastWrite = Date.now();
    this.countdown.set(null);
  }

  async logout(reason: 'idle' | 'age' | 'manual'): Promise<void> {
    if (this.ending) return;
    this.ending = true;
    this.countdown.set(null);
    await this.auth.signOut();

    if (reason === 'manual') {
      await this.router.navigate(['/home']);
    } else {
      await this.router.navigate(['/login'], { queryParams: { expired: reason } });
    }
  }
}