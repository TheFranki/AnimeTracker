import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { AuthService } from '../services/auth';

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

  async login(form: NgForm): Promise<void> {
    const { email, password } = form.value;
    this.error.set('');
    this.loading.set(true);

    const { error } = await this.auth.signIn(String(email).trim(), password);
    this.loading.set(false);

    if (error) {
      this.error.set(this.message(error.code));
      return;
    }
    await this.router.navigate(['/homelogin']);
  }

  private message(code?: string): string {
    switch (code) {
      case 'invalid_credentials':
        return 'Correo o contraseña incorrectos.';
      case 'email_not_confirmed':
        return 'Confirma tu correo antes de iniciar sesión.';
      case 'over_request_rate_limit':
        return 'Demasiados intentos. Espera un momento.';
      default:
        return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
    }
  }
}