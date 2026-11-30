import { Component, ElementRef, HostListener, inject, output, signal, input } from '@angular/core';
import { cardContent, status } from '../anime';

@Component({
  imports: [],
  selector: 'app-anime-card',
  styleUrl: './anime-card.css',
  templateUrl: './anime-card.html',
})

export class AnimeCard {
  card = input.required<cardContent>();
  favorito = output<void>();
  status = output<status | null>();

  interactive = input(true);

  readonly estado: status[] = ['Pendientes', 'Finalizados', 'Próximamente'];
  
  menuOpen = signal(false);

  private host = inject(ElementRef<HTMLElement>);

  change(e: status | null): void{
    this.status.emit(e);
    this.menuOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: Event): void{
    if(!this.host.nativeElement.contains(event.target)){
      this.menuOpen.set(false);
    }
  }
}
