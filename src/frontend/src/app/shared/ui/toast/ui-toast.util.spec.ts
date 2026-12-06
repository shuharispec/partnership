import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TOAST_DURATION_MS,
  MAX_VISIBLE_TOASTS,
  ToastQueueState,
  UiToastItem,
  dismissToastFromQueue,
  enqueueToast
} from './ui-toast.util';

function makeToast(id: string): UiToastItem {
  return {
    id,
    tone: 'info',
    message: `Message ${id}`,
    duration: DEFAULT_TOAST_DURATION_MS
  };
}

describe('ui-toast.util', () => {
  it('limits visible toasts to MAX_VISIBLE_TOASTS and promotes queued items FIFO on dismiss', () => {
    let state: ToastQueueState = { visible: [], queued: [] };

    for (let i = 1; i <= MAX_VISIBLE_TOASTS + 2; i++) {
      state = enqueueToast(state, makeToast(`t${i}`));
    }

    expect(state.visible.map((t) => t.id)).toEqual(['t1', 't2', 't3']);
    expect(state.queued.map((t) => t.id)).toEqual(['t4', 't5']);

    state = dismissToastFromQueue(state, 't2');
    expect(state.visible.map((t) => t.id)).toEqual(['t1', 't3', 't4']);
    expect(state.queued.map((t) => t.id)).toEqual(['t5']);
  });
});
