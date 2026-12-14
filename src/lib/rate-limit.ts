/**
 * Rate limiting sederhana berbasis memori (proteksi brute force & abuse).
 * Untuk produksi multi-instance, ganti dengan store terdistribusi (mis. Redis)
 * — lihat docs/DEPLOYMENT.md. Cocok untuk single-instance sandbox/dev.
 */
interface Bucket {
  count: number;
  windowStart: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(nowMs: number) {
  if (nowMs - lastSweep < 60_000) return;
  lastSweep = nowMs;
  for (const [key, b] of buckets) {
    if (nowMs - b.windowStart > 3_600_000) buckets.delete(key);
  }
}

export interface RateResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Jendela geser sederhana per kunci. */
export function checkRateLimit(key: string, limit: number, windowMs: number): RateResult {
  sweep(Date.now());
  const nowMs = Date.now();
  const b = buckets.get(key);
  if (!b || nowMs - b.windowStart > windowMs) {
    buckets.set(key, { count: 1, windowStart: nowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  if (b.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((b.windowStart + windowMs - nowMs) / 1000),
    };
  }
  b.count += 1;
  return { allowed: true, remaining: limit - b.count, retryAfterSeconds: 0 };
}
