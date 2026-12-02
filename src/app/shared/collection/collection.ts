import { Component, computed, input, output, signal } from '@angular/core';
import { cardContent, status } from '../../services/anime';
import { AnimeCard } from '../../services/anime-card/anime-card';

type Tab = 'Todos' | 'Pendientes' | 'Finalizados' | 'Favoritos' | 'Próximamente';

@Component({
  selector: 'app-collection',
  imports: [AnimeCard],
  templateUrl: './collection.html',
  styleUrl: './collection.css',
})
export class Collection {
  cards = input.required<cardContent[]>();
  interactive = input(false);
  heading = input('Historias que se quedan');
  emptyText = input('Aún no hay animes en esta lista.');

  toggle = output<number>();
  changeStatus = output<{ id: number; estado: status | null }>();

  readonly tabs: Tab[] = ['Todos', 'Pendientes', 'Finalizados', 'Favoritos', 'Próximamente'];
  tab = signal<Tab>('Todos');
  query = signal('');

  private matches(tab: Tab) {
    return (c: cardContent) => {
      if (tab === 'Todos') return c.favorito || c.estado !== null;
      if (tab === 'Favoritos') return c.favorito;
      return c.estado === tab;
    };
  }

  count(tab: Tab): number {
    return this.cards().filter(this.matches(tab)).length;
  }

  total = computed(() => this.count('Todos'));

  visible = computed(() => {
    const q = this.query().toLowerCase().trim();
    return this.cards()
      .filter(this.matches(this.tab()))
      .filter(c => c.title.toLowerCase().includes(q));
  });
}