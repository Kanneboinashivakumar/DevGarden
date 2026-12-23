// ponytail: in-memory fixed window per instance. Enough to stop casual abuse of the GitHub token;
// for multi-region production traffic, swap for a shared store (e.g. Upstash Redis).
const hits = new Map<string, { n: number; reset: number }>();

export function allow(key: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const e = hits.get(key);
  if (!e || e.reset < now) {
    // Full: drop the oldest visitors, never a global quota. Clearing everything would let made-up addresses reset every limit.
    if (hits.size >= 10_000) for (const k of hits.keys()) if (!k.endsWith(":global") && hits.delete(k) && hits.size < 9_000) break;
    hits.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  return ++e.n <= limit;
}

/** Address characters only, so a made-up header can't name another counter or grow without limit. */
export const clientKey = (h: Headers) =>
  (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").replace(/[^\da-f.:]/gi, "").slice(0, 45) || "local";
