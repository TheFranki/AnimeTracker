import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionGuard } from './session-guard/session-guard';
import { ToastHost } from './shared/toast/toast';
import { SecretUnlock } from './services/secret-unlock/secret-unlock';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, SessionGuard, ToastHost],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private secret = inject(SecretUnlock);
}