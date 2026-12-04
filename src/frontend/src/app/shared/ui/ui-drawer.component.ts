import { Component, HostListener, input, output } from '@angular/core';

@Component({
  selector: 'ui-drawer',
  standalone: true,
  template: `
    <div
      class="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="ariaLabel() || title()"
    >
      <div class="w-full max-w-lg bg-surface h-full shadow-2xl border-l border-edge flex flex-col overflow-hidden">
        <header class="px-6 py-5 border-b border-edge flex items-center justify-between bg-canvas/70">
          <div>
            <h2 class="text-lg font-semibold text-ink tracking-tight">{{ title() }}</h2>
            @if (subtitle()) {
              <p class="text-xs text-ink-muted mt-0.5">{{ subtitle() }}</p>
            }
          </div>
          <button
            type="button"
            (click)="closed.emit()"
            class="rounded-lg p-2 text-ink-muted hover:text-ink hover:bg-canvas-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            aria-label="Close drawer"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div class="flex-1 overflow-y-auto">
          <ng-content></ng-content>
        </div>
      </div>
    </div>
  `
})
export class UiDrawerComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);

  readonly closed = output<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closed.emit();
  }
}
