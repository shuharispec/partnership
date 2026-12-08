import { AuthSession } from '../models/auth.models';

export function isSessionExpired(session: AuthSession | null, nowMs: number = Date.now()): boolean {
  if (!session || !session.accessToken || !session.expiresAt) {
    return true;
  }

  const expiresMs = Date.parse(session.expiresAt);
  if (Number.isNaN(expiresMs)) {
    return true;
  }

  return expiresMs <= nowMs;
}

export function parseStoredSession(raw: string | null, nowMs: number = Date.now()): AuthSession | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.accessToken !== 'string' ||
      typeof parsed.expiresAt !== 'string' ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.email !== 'string' ||
      !Array.isArray(parsed.roles)
    ) {
      return null;
    }

    const session: AuthSession = {
      accessToken: parsed.accessToken,
      expiresAt: parsed.expiresAt,
      userId: parsed.userId,
      email: parsed.email,
      roles: parsed.roles.map(String),
      personId: typeof parsed.personId === 'string' ? parsed.personId : undefined,
      partnerId: typeof parsed.partnerId === 'string' ? parsed.partnerId : null
    };

    return isSessionExpired(session, nowMs) ? null : session;
  } catch {
    return null;
  }
}
