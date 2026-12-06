import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface UiBreadcrumbItem {
  label: string;
  link?: string | unknown[];
}

@Component({
  selector: 'ui-breadcrumb',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav aria-label="Breadcrumb" class="text-xs font-medium text-ink-muted">
      <ol class="flex flex-wrap items-center gap-1.5">
        @for (item of items(); track item.label; let isLast = $last; let i = $index) {
          @if (shouldCollapse(i, items().length)) {
            @if (i === 1) {
              <li class="sm:hidden flex items-center gap-1.5" aria-hidden="true">
                <span>…</span>
                <span>/</span>
              </li>
            }
            <li class="hidden sm:flex items-center gap-1.5">
              @if (item.link && !isLast) {
                <a [routerLink]="item.link" class="hover:text-ink transition-colors">{{ item.label }}</a>
              } @else {
                <span>{{ item.label }}</span>
              }
              @if (!isLast) {
                <span aria-hidden="true">/</span>
              }
            </li>
          } @else {
            <li class="flex items-center gap-1.5">
              @if (isLast) {
                <span aria-current="page" class="font-semibold text-ink">{{ item.label }}</span>
              } @else if (item.link) {
                <a [routerLink]="item.link" class="hover:text-ink transition-colors">{{ item.label }}</a>
                <span aria-hidden="true">/</span>
              } @else {
                <span>{{ item.label }}</span>
                <span aria-hidden="true">/</span>
              }
            </li>
          }
        }
      </ol>
    </nav>
  `
})
export class UiBreadcrumbComponent {
  readonly items = input.required<readonly UiBreadcrumbItem[]>();
  readonly count = computed(() => this.items().length);

  shouldCollapse(index: number, total: number): boolean {
    return total > 3 && index > 0 && index < total - 1;
  }
}
