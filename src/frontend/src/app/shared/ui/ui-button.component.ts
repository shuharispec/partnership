import { Component, computed, inject, input, output } from '@angular/core';
import { UiTooltipDirective } from './ui-tooltip.directive';

export type UiButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'chrome';
export type UiButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'ui-button',
  standalone: true,
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  host: {
    '[class.block]': 'fullWidth()',
    '[class.w-full]': 'fullWidth()',
    '[class.inline-block]': '!fullWidth()',
    '[class.cursor-not-allowed]': 'disabled() || loading()'
  },
  template: `
    <button
      [type]="type()"
      [disabled]="disabled() || loading()"
      [attr.aria-label]="ariaLabel() || null"
      [attr.aria-busy]="loading() ? 'true' : null"
      [attr.aria-describedby]="tooltipAriaDescribedBy()"
      [class]="buttonClasses()"
      (click)="onClick($event)"
    >
      @if (loading()) {
        <span
          class="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        ></span>
      }
      <ng-content></ng-content>
    </button>
  `
})
export class UiButtonComponent {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });

  readonly variant = input<UiButtonVariant>('primary');
  readonly size = input<UiButtonSize>('md');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly fullWidth = input(false);
  readonly ariaLabel = input<string | undefined>(undefined);

  readonly clicked = output<MouseEvent>();
  readonly tooltipAriaDescribedBy = computed(() => this.tooltipDir?.ariaDescribedBy() ?? null);

  readonly buttonClasses = computed(() => {
    const base =
      'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none';

    const sizes: Record<UiButtonSize, string> = {
      sm: 'px-2.5 py-1.5 text-xs',
      md: 'px-4 py-2.5 text-sm',
      lg: 'px-5 py-3 text-sm'
    };

    const variants: Record<UiButtonVariant, string> = {
      primary: 'bg-brand text-surface hover:bg-brand-hover shadow-sm',
      secondary: 'border border-edge-strong bg-surface text-ink hover:bg-canvas-subtle shadow-sm',
      ghost: 'text-brand hover:text-brand-hover hover:bg-brand-soft',
      danger: 'bg-status-danger text-surface hover:opacity-90 shadow-sm',
      chrome: 'border border-chrome-border bg-chrome-elevated text-stone-200 hover:bg-slate-800'
    };

    const width = this.fullWidth() ? 'w-full' : '';
    return `${base} ${sizes[this.size()]} ${variants[this.variant()]} ${width}`.trim();
  });

  onClick(event: MouseEvent): void {
    if (!this.disabled() && !this.loading()) {
      this.clicked.emit(event);
    }
  }
}
