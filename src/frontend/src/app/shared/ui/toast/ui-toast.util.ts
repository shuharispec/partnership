export type UiToastTone = 'success' | 'info' | 'warning' | 'error';

export interface UiToastOptions {
  title?: string;
  duration?: number;
  actionLabel?: string;
  action?: () => void;
}

export interface UiToastItem {
  id: string;
  tone: UiToastTone;
  message: string;
  title?: string;
  duration: number | null;
  actionLabel?: string;
  action?: () => void;
}

export const MAX_VISIBLE_TOASTS = 3;
export const DEFAULT_TOAST_DURATION_MS = 5000;

export interface ToastQueueState {
  visible: readonly UiToastItem[];
  queued: readonly UiToastItem[];
}

export function enqueueToast(state: ToastQueueState, item: UiToastItem): ToastQueueState {
  if (state.visible.length < MAX_VISIBLE_TOASTS) {
    return {
      visible: [...state.visible, item],
      queued: state.queued
    };
  }
  return {
    visible: state.visible,
    queued: [...state.queued, item]
  };
}

export function dismissToastFromQueue(state: ToastQueueState, id: string): ToastQueueState {
  const nextVisible = state.visible.filter((t) => t.id !== id);
  if (nextVisible.length < MAX_VISIBLE_TOASTS && state.queued.length > 0) {
    const [next, ...rest] = state.queued;
    return {
      visible: [...nextVisible, next],
      queued: rest
    };
  }
  return {
    visible: nextVisible,
    queued: state.queued.filter((t) => t.id !== id)
  };
}
