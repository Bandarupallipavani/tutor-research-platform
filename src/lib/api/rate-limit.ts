import { AuthError } from "@/lib/auth/guard";

export function enforceRateLimit(key: string, limit: number, windowMs: number): void {
  if (!checkRateLimit(key, limit, windowMs).allowed) {
    throw new AuthError("Too many requests — please slow down a little and try again.", 429);
  }
}

/**
 * In-memory fixed-window rate limiter. Sufficient for a single Node
 * instance; a multi-instance deployment should swap this for a shared store
 * (Redis) behind the same `checkRateLimit` signature.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0 };
  }

  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count };
}
