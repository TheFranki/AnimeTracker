import { Injectable, computed, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })

export class CatalogFilters {
  readonly adult = signal('');
  readonly search = signal('');
  readonly format = signal('');
  readonly genre = signal('');
  readonly year = signal('');
  readonly airing = signal('');
  readonly sort = signal('');

  readonly hasFilters = computed(
    () => !!(this.format() || this.genre() || this.year() || this.airing() || this.sort() || this.adult())
  );

  clearFilters(): void {
    this.format.set('');
    this.genre.set('');
    this.year.set('');
    this.airing.set('');
    this.sort.set('');
    this.adult.set('');
  }
}