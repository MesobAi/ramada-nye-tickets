import "server-only";
import { headers } from "next/headers";

type BucketEntry = {
  count: number;
  resetAt: number;
};

const globalStore = globalThis as typeof globalThis & {
  __ramadaRateLimits?: Map<string, BucketEntry>;
};

const store =
  globalStore.__ramadaRateLimits ??
  (globalStore.__ramadaRateLimits = new Map<string, BucketEntry>());

/** Extracts the best-effort client IP from reverse-proxy / Vercel headers. */
export async function getClientIp(): Promise<string> {
  try {
    const h = await headers();
    const xff = h.get("x-forwarded-for");
    if (xff) {
      const first = xff.split(",")[0]?.trim();
      if (first) return first;
    }
    const realIp = h.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  } catch {
    // Called outside an HTTP request context (e.g. unit test).
  }
  return "local";
}

function pruneExpired(now: number) {
  if (store.size < 1000) return;
  for (const [k, entry] of store.entries()) {
    if (entry.resetAt <= now) store.delete(k);
  }
}

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSeconds: number };

/**
 * Fixed-window rate limiter keyed by scope + identifier.
 * Keeps memory bounded by pruning expired entries when the map grows.
 */
export function checkRateLimit(
  scope: string,
  identifier: string,
  maxRequests: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  pruneExpired(now);
  const key = `${scope}:${identifier}`;
  const current = store.get(key);

  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: maxRequests - 1 };
  }

  if (current.count >= maxRequests) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { ok: true, remaining: maxRequests - current.count };
}
