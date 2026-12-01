/**
 * Protection anti-brute-force de la connexion admin :
 * au maximum 5 tentatives échouées par email sur une fenêtre
 * glissante de 15 minutes, ensuite le compte est verrouillé
 * jusqu'à l'expiration de la fenêtre.
 */

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

type AttemptRecord = {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
};

const globalForLimiter = globalThis as unknown as {
  adminLoginAttempts: Map<string, AttemptRecord> | undefined;
};

const attempts: Map<string, AttemptRecord> =
  globalForLimiter.adminLoginAttempts ?? new Map<string, AttemptRecord>();
globalForLimiter.adminLoginAttempts = attempts;

function cleanup(now: number): void {
  for (const [key, record] of attempts.entries()) {
    if (now - record.firstAttemptAt > WINDOW_MS && record.lockedUntil < now) {
      attempts.delete(key);
    }
  }
}

export type RateLimitState = {
  locked: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
};

export function getRateLimitState(key: string): RateLimitState {
  const now = Date.now();
  cleanup(now);
  const record = attempts.get(key.toLowerCase());
  if (!record) {
    return { locked: false, remainingAttempts: MAX_ATTEMPTS, retryAfterSeconds: 0 };
  }
  const inWindow = now - record.firstAttemptAt <= WINDOW_MS;
  if (!inWindow) {
    return { locked: false, remainingAttempts: MAX_ATTEMPTS, retryAfterSeconds: 0 };
  }
  if (record.lockedUntil > now) {
    return {
      locked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000),
    };
  }
  return {
    locked: false,
    remainingAttempts: Math.max(MAX_ATTEMPTS - record.count, 0),
    retryAfterSeconds: 0,
  };
}

export function recordFailedAttempt(key: string): RateLimitState {
  const now = Date.now();
  const normalized = key.toLowerCase();
  const record = attempts.get(normalized);
  if (!record || now - record.firstAttemptAt > WINDOW_MS) {
    attempts.set(normalized, { count: 1, firstAttemptAt: now, lockedUntil: 0 });
    return { locked: false, remainingAttempts: MAX_ATTEMPTS - 1, retryAfterSeconds: 0 };
  }
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = record.firstAttemptAt + WINDOW_MS;
    return {
      locked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000),
    };
  }
  return { locked: false, remainingAttempts: MAX_ATTEMPTS - record.count, retryAfterSeconds: 0 };
}

export function clearAttempts(key: string): void {
  attempts.delete(key.toLowerCase());
}
