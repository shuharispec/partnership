import { Component, computed, input, output } from '@angular/core';

export type UiAlertTone = 'error' | 'warning' | 'success' | 'info';

@Component({
  selector: 'ui-alert',
  standalone: true,
  template: `
    <div [class]="containerClasses()" role="alert">
      <div class="min-w-0">
        @if (title()) {
          <p class="font-semibold">{{ title() }}</p>
        }
        <p [class.font-medium]="!title()">{{ message() }}</p>
        @if (code()) {
          <p class="mt-1 text-xs font-mono opacity-80">Code: {{ code() }}</p>
        }
      </div>
      @if (actionLabel()) {
        <button
          type="button"
          (click)="actionClicked.emit()"
          class="text-xs font-semibold underline hover:no-underline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current rounded"
        >
          {{ actionLabel() }}
        </button>
      }
    </div>
  `
})
export class UiAlertComponent {
  readonly tone = input<UiAlertTone>('error');
  readonly title = input<string | undefined>(undefined);
  readonly message = input.required<string>();
  readonly code = input<string | undefined>(undefined);
  readonly actionLabel = input<string | undefined>(undefined);

  readonly actionClicked = output<void>();

  readonly containerClasses = computed(() => {
    const base = 'rounded-lg border px-4 py-3 text-sm flex items-center justify-between gap-4';

    const tones: Record<UiAlertTone, string> = {
      error: 'border-rose-200 bg-status-danger-bg text-status-danger',
      warning: 'border-amber-200 bg-status-pending-bg text-status-pending',
      success: 'border-emerald-200 bg-status-active-bg text-status-active',
      info: 'border-brand-border bg-brand-soft text-brand'
    };

    return `${base} ${tones[this.tone()]}`;
  });
}
