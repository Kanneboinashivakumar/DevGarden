// ponytail: in-memory fixed window per instance. Enough to stop casual abuse of the GitHub token;
// for multi-region production traffic, swap for a shared store (e.g. Upstash Redis).
const hits = new Map<string, { n: number; reset: number }>();

export function allow(key: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const e = hits.get(key);
  if (!e || e.reset < now) {
    if (hits.size > 10_000) hits.clear();
    hits.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  return ++e.n <= limit;
}

export const clientKey = (h: Headers) => (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
