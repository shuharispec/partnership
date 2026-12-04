import { Component, computed, input } from '@angular/core';

export type UiCardPadding = 'none' | 'sm' | 'md' | 'lg';

@Component({
  selector: 'ui-card',
  standalone: true,
  template: `
    <div [class]="cardClasses()">
      <ng-content></ng-content>
    </div>
  `
})
export class UiCardComponent {
  readonly padding = input<UiCardPadding>('md');

  readonly cardClasses = computed(() => {
    const paddings: Record<UiCardPadding, string> = {
      none: '',
      sm: 'p-4',
      md: 'p-6',
      lg: 'p-8'
    };

    return `rounded-xl bg-surface border border-edge shadow-sm ${paddings[this.padding()]}`.trim();
  });
}
