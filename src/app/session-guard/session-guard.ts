
import { Component, inject } from '@angular/core';
import { SessionWatch } from '../services/session-watch';
import { ConfirmDialog } from '../shared/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-session-guard',
  standalone: true,
  imports: [ConfirmDialog],
  templateUrl: './session-guard.html',
})
export class SessionGuard {

  private readonly watch = inject(SessionWatch);

  countdown = this.watch.countdown;

  stay(): void {
    this.watch.stay();
  }

  leave(): void {
    void this.watch.logout('manual');
  }
}
