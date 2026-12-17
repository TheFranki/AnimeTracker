import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { AuthService, SignInError } from '../services/auth';

@Component({
  selector: 'app-login',
  imports: [RouterLink, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  loading = signal(false);
  error = signal('');

  showPassword = false;

  expired = inject(ActivatedRoute).snapshot.queryParamMap.get('expired');

  async login(form: NgForm): Promise<void> {
    const { email, password } = form.value;
    this.error.set('');
    this.loading.set(true);

    const { error } = await this.auth.signIn(String(email).trim(), password);
    this.loading.set(false);

    if (error) {
      this.error.set(this.message(error));
      return;
    }
    await this.router.navigate(['/homelogin']);
  }

  private minutes(seconds = 900): string {
    const m = Math.max(1, Math.ceil(seconds / 60));
    return m === 1 ? '1 minuto' : `${m} minutos`;
  }

  private message(e: SignInError): string {
    switch (e.code) {
      case 'invalid_credentials':
        if (e.remaining === undefined) return 'Correo o contraseña incorrectos.';
        return e.remaining > 0
          ? `Correo o contraseña incorrectos. Te ${e.remaining === 1 ? 'queda 1 intento' : `quedan ${e.remaining} intentos`}.`
          : `Demasiados intentos. Podrás volver a intentarlo en ${this.minutes(e.retryAfter)}.`;
      case 'too_many_attempts':
        return `Demasiados intentos. Inténtalo de nuevo en ${this.minutes(e.retryAfter)}.`;
      case 'email_not_confirmed':
        return 'Confirma tu correo antes de iniciar sesión.';
      case 'over_request_rate_limit':
        return 'Hay muchas solicitudes en este momento. Espera un momento.';
      default:
        return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
    }
  }

  togglePasswordVisibility():void{
    this.showPassword = !this.showPassword;
  }
}