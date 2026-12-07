import { Component, computed, input } from '@angular/core';

export type UiCardPadding = 'none' | 'sm' | 'md' | 'lg';
export type UiCardAccent = 'none' | 'primary' | 'success' | 'info' | 'warning' | 'danger';

@Component({
  selector: 'ui-card',
  standalone: true,
  template: `
    <div [class]="cardClasses()">
      @if (title()) {
        <div class="px-5 py-3 bg-canvas-subtle border-b border-edge flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-ink truncate">{{ title() }}</h3>
            @if (subtitle()) {
              <p class="text-xs text-ink-muted truncate mt-0.5">{{ subtitle() }}</p>
            }
          </div>
          <ng-content select="[card-actions]"></ng-content>
        </div>
      }
      <div [class]="bodyClasses()">
        <ng-content></ng-content>
      </div>
    </div>
  `
})
export class UiCardComponent {
  readonly padding = input<UiCardPadding>('md');
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly accent = input<UiCardAccent>('none');

  readonly cardClasses = computed(() => {
    const accents: Record<UiCardAccent, string> = {
      none: '',
      primary: 'border-t-2 border-t-brand',
      success: 'border-t-2 border-t-status-active',
      info: 'border-t-2 border-t-status-info',
      warning: 'border-t-2 border-t-accent',
      danger: 'border-t-2 border-t-status-danger'
    };

    return `rounded-hpanel bg-surface border border-edge ${accents[this.accent()]}`.trim();
  });

  readonly bodyClasses = computed(() => {
    const paddings: Record<UiCardPadding, string> = {
      none: '',
      sm: 'p-3.5',
      md: 'p-5',
      lg: 'p-6'
    };

    return paddings[this.padding()];
  });
}
