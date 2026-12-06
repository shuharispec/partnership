import { Injectable, computed, signal } from '@angular/core';
import {
  DEFAULT_TOAST_DURATION_MS,
  ToastQueueState,
  UiToastItem,
  UiToastOptions,
  UiToastTone,
  dismissToastFromQueue,
  enqueueToast
} from './ui-toast.util';

export { type UiToastOptions, type UiToastTone, type UiToastItem } from './ui-toast.util';

let nextToastId = 0;

@Injectable({ providedIn: 'root' })
export class UiToastService {
  private readonly queueState = signal<ToastQueueState>({ visible: [], queued: [] });
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  readonly toasts = computed(() => this.queueState().visible);

  success(message: string, options?: UiToastOptions): string {
    return this.add('success', message, options);
  }

  info(message: string, options?: UiToastOptions): string {
    return this.add('info', message, options);
  }

  warning(message: string, options?: UiToastOptions): string {
    return this.add('warning', message, options);
  }

  error(message: string, options?: UiToastOptions): string {
    return this.add('error', message, options);
  }

  dismiss(id: string): void {
    this.clearTimer(id);
    this.queueState.update((state) => {
      const next = dismissToastFromQueue(state, id);
      for (const item of next.visible) {
        if (!this.timers.has(item.id) && item.duration !== null) {
          this.scheduleAutoDismiss(item);
        }
      }
      return next;
    });
  }

  clear(): void {
    for (const id of this.timers.keys()) {
      this.clearTimer(id);
    }
    this.queueState.set({ visible: [], queued: [] });
  }

  pauseTimer(id: string): void {
    this.clearTimer(id);
  }

  resumeTimer(id: string): void {
    const item = this.queueState().visible.find((t) => t.id === id);
    if (item && item.duration !== null) {
      this.scheduleAutoDismiss(item);
    }
  }

  private add(tone: UiToastTone, message: string, options?: UiToastOptions): string {
    const id = `ui-toast-${++nextToastId}`;
    const duration =
      options?.duration !== undefined
        ? options.duration
        : tone === 'error'
          ? null
          : DEFAULT_TOAST_DURATION_MS;

    const item: UiToastItem = {
      id,
      tone,
      message,
      title: options?.title,
      duration,
      actionLabel: options?.actionLabel,
      action: options?.action
    };

    this.queueState.update((state) => enqueueToast(state, item));
    if (this.queueState().visible.some((t) => t.id === id) && duration !== null) {
      this.scheduleAutoDismiss(item);
    }
    return id;
  }

  private scheduleAutoDismiss(item: UiToastItem): void {
    if (item.duration === null || item.duration <= 0) {
      return;
    }
    this.clearTimer(item.id);
    const timer = setTimeout(() => this.dismiss(item.id), item.duration);
    this.timers.set(item.id, timer);
  }

  private clearTimer(id: string): void {
    const existing = this.timers.get(id);
    if (existing !== undefined) {
      clearTimeout(existing);
      this.timers.delete(id);
    }
  }
}
