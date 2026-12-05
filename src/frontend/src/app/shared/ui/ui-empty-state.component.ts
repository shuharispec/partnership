import { Component, input, output } from '@angular/core';
import { UiButtonComponent } from './ui-button.component';

@Component({
  selector: 'ui-empty-state',
  standalone: true,
  imports: [UiButtonComponent],
  template: `
    <div class="px-6 py-12 text-center space-y-3">
      <div
        class="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-canvas-subtle border border-edge text-ink-muted"
        aria-hidden="true"
      >
        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
          <path stroke-linecap="round" stroke-linejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
        </svg>
      </div>
      <div class="space-y-1">
        <p class="text-sm font-semibold text-ink">{{ title() }}</p>
        @if (description()) {
          <p class="text-xs text-ink-muted max-w-sm mx-auto">{{ description() }}</p>
        }
      </div>
      @if (actionLabel()) {
        <div class="pt-1">
          <ui-button variant="primary" size="sm" (clicked)="actionClicked.emit()">
            {{ actionLabel() }}
          </ui-button>
        </div>
      }
    </div>
  `
})
export class UiEmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string | undefined>(undefined);
  readonly actionLabel = input<string | undefined>(undefined);

  readonly actionClicked = output<void>();
}
