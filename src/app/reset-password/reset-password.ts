import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth';
import { passwordChecks } from '../services/password-rules';


@Component({
  selector: 'app-reset-password',
  imports: [RouterLink, FormsModule],
  templateUrl: './reset-password.html',
})
export class ResetPassword {
  private router = inject(Router);

  private auth = inject(AuthService);

  checking = signal(true);
  valid = signal(false);
  done = signal(false);
  loading = signal(false);
  error = signal('');

  password = '';
  confirm = '';
  showPassword = false;

  get checks() {
    return passwordChecks(this.password);
  }

  get passwordValid(): boolean {
    return this.checks.every(c => c.ok);
  }

  constructor() {
    void this.init();
  }

  private async init(): Promise<void> {
    await this.auth.ready;
    this.valid.set(this.auth.recovery());
    this.checking.set(false);
  }

  async submit(): Promise<void> {
    this.error.set('');
    if (!this.passwordValid) {
      this.error.set('La contraseña no cumple los requisitos.');
      return;
    }
    if (this.password !== this.confirm) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }

    this.loading.set(true);
    const { error } = await this.auth.updatePassword(this.password);

    if (error) {
      this.loading.set(false);
      this.error.set(this.message(error.code));
      return;
    }

    await this.auth.signOutEverywhere();
    this.loading.set(false);
    this.done.set(true);
  }

  private message(code?: string): string {
    switch (code) {
      case 'same_password':
        return 'La contraseña nueva debe ser distinta a la anterior.';
      case 'weak_password':
        return 'La contraseña no cumple los requisitos de seguridad.';
      default:
        return 'No se pudo cambiar la contraseña. Pide un enlace nuevo e inténtalo de nuevo.';
    }
  }
  async cancel(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigate(['/login']);
  }
}