import { Component, computed, input, output } from '@angular/core';

type Item = { n: number | null; far: boolean };

@Component({
  selector: 'app-pagination',
  templateUrl: './pagination.html',
  styleUrl: './pagination.css',
})
export class Pagination {
  page = input.required<number>();
  known = input.required<number>();
  ended = input(false);
  disabled = input(false);

  go = output<number>();

  items = computed<Item[]>(() => {
    const p = this.page();
    const k = Math.max(this.known(), p);

    const pages = new Set<number>([1, k]);
    for (let i = p - 2; i <= p + 2; i++) {
      if (i >= 1 && i <= k) pages.add(i);
    }
    const sorted = [...pages].sort((a, b) => a - b);

    const out: Item[] = [];
    sorted.forEach((n, i) => {
      if (i > 0 && n - sorted[i - 1] > 1) out.push({ n: null, far: false });
      out.push({ n, far: Math.abs(n - p) === 2 && n !== 1 && n !== k });
    });
    if (!this.ended()) out.push({ n: null, far: false });
    return out;
  });
}