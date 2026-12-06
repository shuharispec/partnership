import { Component, inject } from '@angular/core';
import { UiToastItem, UiToastService, UiToastTone } from './ui-toast.service';

@Component({
  selector: 'ui-toast-outlet',
  standalone: true,
  template: `
    <div
      class="fixed top-[72px] left-4 right-4 sm:left-auto sm:right-5 sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          [attr.role]="toast.tone === 'error' ? 'alert' : 'status'"
          [attr.aria-live]="toast.tone === 'error' ? 'assertive' : 'polite'"
          [class]="toastClasses(toast.tone)"
          (mouseenter)="toastService.pauseTimer(toast.id)"
          (mouseleave)="toastService.resumeTimer(toast.id)"
          (focusin)="toastService.pauseTimer(toast.id)"
          (focusout)="toastService.resumeTimer(toast.id)"
        >
          <div class="flex-1 min-w-0">
            @if (toast.title) {
              <p class="text-xs font-semibold uppercase tracking-wide opacity-90">{{ toast.title }}</p>
            }
            <p class="text-sm font-medium break-words">{{ toast.message }}</p>
            @if (toast.actionLabel && toast.action) {
              <button
                type="button"
                class="mt-1.5 text-xs font-semibold underline underline-offset-2 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded"
                (click)="onAction(toast)"
              >
                {{ toast.actionLabel }}
              </button>
            }
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            class="shrink-0 rounded p-1 text-xs opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            (click)="toastService.dismiss(toast.id)"
          >
            ✕
          </button>
        </div>
      }
    </div>
  `
})
export class UiToastOutletComponent {
  protected readonly toastService = inject(UiToastService);

  toastClasses(tone: UiToastTone): string {
    const base =
      'pointer-events-auto flex items-start gap-3 rounded-popover border border-l-4 px-4 py-3 shadow-lg transition-all';
    const tones: Record<UiToastTone, string> = {
      success: 'bg-surface text-ink border-edge border-l-status-active',
      info: 'bg-surface text-ink border-edge border-l-status-info',
      warning: 'bg-surface text-ink border-edge border-l-accent',
      error: 'bg-surface text-ink border-edge border-l-status-danger'
    };
    return `${base} ${tones[tone]}`;
  }

  onAction(toast: UiToastItem): void {
    toast.action?.();
    this.toastService.dismiss(toast.id);
  }
}
