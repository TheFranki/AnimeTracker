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

  readonly origin = signal('JP');

  readonly availability = signal('intl');

  readonly hasFilters = computed(
    () => !!(this.format() || this.genre() || this.year() || this.airing() || this.sort() ||
      this.adult() || this.origin() !== 'JP' || this.availability() !== 'intl')
  );

  clearFilters(): void {
    this.format.set('');
    this.genre.set('');
    this.year.set('');
    this.airing.set('');
    this.sort.set('');
    this.adult.set('');
    this.origin.set('JP');
    this.availability.set('intl');
  }
}