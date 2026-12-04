import { describe, expect, it } from 'vitest';
import { isSessionExpired, parseStoredSession } from './auth-session.util';

describe('auth-session.util', () => {
  const fixedNow = Date.parse('2026-12-03T12:00:00.000Z');

  it('returns parsed session when token is valid and not expired', () => {
    const raw = JSON.stringify({
      accessToken: 'jwt.token.here',
      expiresAt: '2026-12-03T13:00:00.000Z',
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'admin@partnership.local',
      roles: ['Admin']
    });

    const session = parseStoredSession(raw, fixedNow);

    expect(session).not.toBeNull();
    expect(session?.email).toBe('admin@partnership.local');
    expect(session?.roles).toEqual(['Admin']);
    expect(isSessionExpired(session, fixedNow)).toBe(false);
  });

  it('rejects expired or malformed sessions', () => {
    const expired = JSON.stringify({
      accessToken: 'jwt.token.here',
      expiresAt: '2026-12-03T11:59:59.000Z',
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'admin@partnership.local',
      roles: ['Admin']
    });

    expect(parseStoredSession(expired, fixedNow)).toBeNull();
    expect(parseStoredSession('not-json', fixedNow)).toBeNull();
    expect(parseStoredSession(null, fixedNow)).toBeNull();
  });
});
