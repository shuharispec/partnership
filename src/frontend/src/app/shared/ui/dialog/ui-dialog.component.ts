import { Component, computed, input, output } from '@angular/core';
import { UiButtonComponent } from '../ui-button.component';

export type UiDialogSize = 'sm' | 'md' | 'lg';

let nextDialogId = 0;

@Component({
  selector: 'ui-dialog',
  standalone: true,
  imports: [UiButtonComponent],
  host: {
    '(document:keydown.escape)': 'onEscape()'
  },
  template: `
    <div
      class="w-full rounded-modal bg-surface border border-edge shadow-2xl overflow-hidden"
      [class]="sizeClass()"
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="titleId"
      [attr.aria-describedby]="description() ? descId : null"
    >
      <div class="color-line"></div>
      <header class="px-6 py-4 bg-canvas-subtle border-b border-edge flex items-start justify-between gap-4">
        <div class="min-w-0">
          <h2 [id]="titleId" class="text-lg font-normal text-ink">{{ title() }}</h2>
          @if (description()) {
            <p [id]="descId" class="mt-1 text-xs text-ink-muted">{{ description() }}</p>
          }
        </div>
        @if (dismissible()) {
          <ui-button
            variant="ghost"
            size="sm"
            ariaLabel="Close dialog"
            (clicked)="closed.emit()"
          >
            ✕
          </ui-button>
        }
      </header>

      <div class="px-6 py-4 text-sm text-ink-secondary">
        <ng-content></ng-content>
      </div>

      <footer class="px-6 py-3.5 border-t border-edge bg-canvas-subtle flex items-center justify-end gap-2">
        <ng-content select="[uiDialogFooter]"></ng-content>
      </footer>
    </div>
  `
})
export class UiDialogComponent {
  private readonly uid = ++nextDialogId;
  readonly titleId = `ui-dialog-title-${this.uid}`;
  readonly descId = `ui-dialog-desc-${this.uid}`;

  readonly title = input.required<string>();
  readonly description = input<string | undefined>(undefined);
  readonly size = input<UiDialogSize>('md');
  readonly dismissible = input(true);

  readonly closed = output<void>();

  readonly sizeClass = computed(() => {
    const sizes: Record<UiDialogSize, string> = {
      sm: 'max-w-sm',
      md: 'max-w-md',
      lg: 'max-w-lg'
    };
    return sizes[this.size()];
  });

  onEscape(): void {
    if (this.dismissible()) {
      this.closed.emit();
    }
  }
}
