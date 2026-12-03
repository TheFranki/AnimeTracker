import { Component, ElementRef, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { cardContent, status } from '../anime';
import { FORMAT_LABEL } from '../anime-labels';

@Component({
  imports: [RouterLink],
  selector: 'app-anime-card',
  styleUrl: './anime-card.css',
  templateUrl: './anime-card.html',
})
export class AnimeCard {
  card = input.required<cardContent>();
  interactive = input(true);
  favorito = output<void>();
  status = output<status | null>();

  readonly estado: status[] = ['Pendientes', 'Finalizados', 'Próximamente'];
  menuOpen = signal(false);

  meta = computed(() => {
    const c = this.card();
    return [c.year, c.format ? (FORMAT_LABEL[c.format] ?? c.format) : null]
      .filter(Boolean)
      .join(' · ');
  });

  note = computed(() => {
    const o = this.card().other;
    if (!o) return '';
    const parts = [o.estado, o.favorito ? '♥' : null].filter(Boolean);
    return parts.length ? `Su lista: ${parts.join(' · ')}` : '';
  });

  private host = inject(ElementRef<HTMLElement>);

  change(e: status | null): void {
    this.status.emit(e);
    this.menuOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: Event): void {
    if (!this.host.nativeElement.contains(event.target)) {
      this.menuOpen.set(false);
    }
  }
}