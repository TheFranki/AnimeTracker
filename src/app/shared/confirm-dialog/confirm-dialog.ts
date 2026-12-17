import { Component, ElementRef, HostListener, effect, input, output, signal, viewChild } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})
export class ConfirmDialog {
  heading = input.required<string>();
  message = input('');
  confirmLabel = input('Aceptar');
  cancelLabel = input('Cancelar');

  checkLabel = input('');

  dismissible = input(true);

  focusOn = input<'confirm' | 'cancel'>('cancel');

  confirmed = output<boolean>();
  cancelled = output<void>();

  checked = signal(false);

  private confirmBtn = viewChild<ElementRef<HTMLButtonElement>>('confirmBtn');
  private cancelBtn = viewChild<ElementRef<HTMLButtonElement>>('cancelBtn');

  constructor() {
    effect(() => {
      const target = this.focusOn() === 'confirm' ? this.confirmBtn() : this.cancelBtn();
      target?.nativeElement.focus();
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.dismissible()) {
      this.cancelled.emit();
    }
  }

  confirm(): void {
    this.confirmed.emit(this.checked());
  }

  cancel(): void {
    this.cancelled.emit();
  }
}