import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth';

const MIN_AGE = 13;

const SYMBOLS = /[!@#$%^&*()_+\-=[\]{};':"\\|<>?,.\/`~]/;

@Component({
  imports: [RouterLink, FormsModule],
  selector: 'app-signup',
  styleUrl: './signup.css',
  templateUrl: './signup.html',
})
export class Signup {
  private auth = inject(AuthService);
  private router = inject(Router);

  showPassword = false;
  showConfirmPassword = false;

  username = '';
  email = '';
  date = '';
  password = '';
  confirmPassword = '';

  loading = signal(false);
  error = signal('');
  info = signal('');

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  formatDate(event: Event): void {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');

    if (value.length > 2) {
      value = value.slice(0, 2) + '/' + value.slice(2);
    }
    if (value.length > 5) {
      value = value.slice(0, 5) + '/' + value.slice(5, 9);
    }
    this.date = value;
  }

  async submit(): Promise<void> {
    this.error.set('');

    if (this.password !== this.confirmPassword) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }

    if (!this.passwordValid){
      this.error.set('La contraseña no cumple los requisitos.');
      return;
    }

    const birth = this.toIsoDate(this.date);
    if (!birth) {
      this.error.set('La fecha no es válida (usa DD/MM/AAAA).');
      return;
    }
    if (!this.isOldEnough(birth)) {
      this.error.set(`Debes tener al menos ${MIN_AGE} años para registrarte.`);
      return;
    }

    this.loading.set(true);
    try {
      const username = this.username.trim();

      if (!(await this.auth.usernameAvailable(username))) {
        this.error.set('Ese nombre de usuario ya está en uso.');
        return;
      }

      const { data, error } = await this.auth.signUp(this.email.trim(), this.password, username, birth);
      if (error) {
        this.error.set(this.message(error.code));
        return;
      }

      if (data.user && data.user.identities?.length === 0) {
        this.error.set('Ese correo ya está registrado.');
        return;
      }

      if (data.session) {
        await this.router.navigate(['/homelogin']);
      } else {
        this.info.set('Cuenta creada. \n Revisa tu correo para confirmar y luego inicia sesión.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  private toIsoDate(value: string): string | null {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (!m) return null;
    const [, dd, mm, yyyy] = m;
    const d = Number(dd), mo = Number(mm), y = Number(yyyy);
    const date = new Date(y, mo - 1, d);
    const real = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d;
    return real && y >= 1900 ? `${yyyy}-${mm}-${dd}` : null;
  }

  private isOldEnough(iso: string): boolean {
    const [y, m, d] = iso.split('-').map(Number);
    const limit = new Date();
    limit.setFullYear(limit.getFullYear() - MIN_AGE);
    return new Date(y, m - 1, d) <= limit;
  }

  private message(code?: string): string {
    switch (code) {
      case 'weak_password':
        return 'La contraseña no cumple los requisitos.';
      case 'over_email_send_rate_limit':
        return 'Se enviaron muchos correos. Espera un momento e inténtalo de nuevo.';
      case 'user_already_exists':
      case 'email_exists':
        return 'Ese correo ya está registrado.';
      default:
        return 'No se pudo crear la cuenta. Revisa los datos; puede que el usuario o el correo ya existan.';
    }
  }

  get checks(): Array<{ok: boolean; label: string}>{
    const p = this.password;
    return[
      {ok: p.length >= 8, label: 'Mínimo 8 letras'},
      {ok: /[a-z]/.test(p), label: 'Una letra minúscula'},
      {ok: /[A-Z]/.test(p), label: 'Una letra mayúscula'},
      {ok: /\d/.test(p), label: 'Un número'},
      {ok: SYMBOLS.test(p), label:'Un símbolo'},
    ];
  }
  get passwordValid():boolean{
    return this.checks.every(c => c.ok);
  }
}