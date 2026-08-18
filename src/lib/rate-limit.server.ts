// Server-only. Limitador de tentativas de login em memória — ajuda a
// dificultar força bruta. Por ser em memória, o contador zera se o processo
// do servidor reiniciar e cada instância (em deploys com múltiplas
// instâncias) tem seu próprio contador — ainda assim é uma proteção básica
// bem melhor do que nenhuma.

interface Bucket {
  count: number;
  firstAttemptAt: number;
}

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 15 * 60 * 1000; // 15 minutos
const MAX_ATTEMPTS = 5;

function liveBucket(key: string, now: number): Bucket | null {
  const existing = buckets.get(key);
  if (!existing) return null;
  if (now - existing.firstAttemptAt > WINDOW_MS) {
    buckets.delete(key);
    return null;
  }
  return existing;
}

export function checkRateLimit(key: string): { blocked: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const bucket = liveBucket(key, now);
  if (bucket && bucket.count >= MAX_ATTEMPTS) {
    return { blocked: true, retryAfterSeconds: Math.ceil((WINDOW_MS - (now - bucket.firstAttemptAt)) / 1000) };
  }
  return { blocked: false };
}

export function recordFailedAttempt(key: string) {
  const now = Date.now();
  const bucket = liveBucket(key, now);
  if (bucket) {
    bucket.count += 1;
  } else {
    buckets.set(key, { count: 1, firstAttemptAt: now });
  }
}

export function clearAttempts(key: string) {
  buckets.delete(key);
}
