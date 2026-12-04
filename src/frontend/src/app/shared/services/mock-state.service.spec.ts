import { describe, expect, it } from 'vitest';
import { MockStateService, PROTOTYPE_VIEW_STATES } from './mock-state.service';

describe('MockStateService', () => {
  it('defaults to filled state and updates reactively across all prototype states', () => {
    const service = new MockStateService();
    expect(service.state()).toBe('filled');

    for (const state of PROTOTYPE_VIEW_STATES) {
      service.setState(state);
      expect(service.state()).toBe(state);
    }
  });
});
