import { Component, inject } from '@angular/core';
import { Toast } from '../../services/toast';

@Component({
  selector: 'app-toast',
  standalone: true,
  template: `
    @if (message(); as m) {
      <div class="toast" role="status" aria-live="polite">
        {{ m }}
      </div>
    }
  `,
  styles: [`
    .toast {
      position: fixed;
      left: 50%;
      bottom: 24px;
      z-index: 3000;
      max-width: calc(100vw - 32px);
      transform: translateX(-50%);
      padding: 10px 20px;
      border: 1px solid #495057;
      border-radius: 999px;
      background: #2b3035;
      color: #f8f9fa;
      font-size: 14px;
      box-shadow: 0 8px 24px rgb(0 0 0 / 45%);
      pointer-events: none;
    }
  `],
})
export class ToastHost {
  message = inject(Toast).message;
}