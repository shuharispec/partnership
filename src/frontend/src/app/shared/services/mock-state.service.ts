import { Injectable, signal } from '@angular/core';

export type PrototypeViewState = 'filled' | 'empty' | 'loading' | 'error';

export const PROTOTYPE_VIEW_STATES: readonly PrototypeViewState[] = [
  'filled',
  'empty',
  'loading',
  'error'
];

@Injectable({ providedIn: 'root' })
export class MockStateService {
  private readonly _state = signal<PrototypeViewState>('filled');

  readonly state = this._state.asReadonly();

  setState(next: PrototypeViewState): void {
    this._state.set(next);
  }
}
