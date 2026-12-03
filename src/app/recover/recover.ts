import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../services/auth';

const COOLDOWN = 60;

@Component({
  imports: [RouterLink, FormsModule],
  selector: 'app-recover',
  styleUrl: './recover.css',
  templateUrl: './recover.html',
})
export class Recover implements OnDestroy {
  private auth = inject(AuthService);

  email = '';
  loading = signal(false);
  sent = signal(false);
  error = signal('');
  wait = signal(0);

  private timer?: ReturnType<typeof setInterval>;

  async submit(): Promise<void> {
    if (this.loading() || this.wait() > 0) return;
    this.error.set('');
    this.loading.set(true);

    const { error } = await this.auth.requestPasswordReset(this.email);
    this.loading.set(false);

    if (error) {
      const limited = error.code === 'over_email_send_rate_limit' || error.status === 429;
      this.error.set(
        limited
          ? 'Se enviaron muchos correos. Espera un momento e inténtalo de nuevo.'
          : 'No se pudo enviar el correo. Inténtalo de nuevo.'
      );
      if (limited) this.startCooldown();
      return;
    }

    this.sent.set(true);
    this.startCooldown();
  }

  private startCooldown(): void {
    clearInterval(this.timer);
    this.wait.set(COOLDOWN);
    this.timer = setInterval(() => {
      this.wait.update(w => w - 1);
      if (this.wait() <= 0) clearInterval(this.timer);
    }, 1000);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }
}