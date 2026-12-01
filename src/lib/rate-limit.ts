/*
  Rate limiting per IP-adres (sliding window, in het geheugen).

  Let op: op Vercel draait de functie op meerdere instanties, die elk hun eigen
  geheugen hebben. Dit vangt herhaald posten vanaf één adres goed af, maar is geen
  harde garantie. Zet daarom ook een rate limit-regel op /api/lead in de Vercel
  Firewall aan. De twee samen geven een stevige bescherming.
*/

const buckets = new Map<string, number[]>();
let lastSweep = 0;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();

  // Af en toe oude sleutels opruimen, zodat het geheugen niet volloopt.
  if (now - lastSweep > windowMs) {
    for (const [k, hits] of buckets) {
      if (!hits.length || now - hits[hits.length - 1] > windowMs) buckets.delete(k);
    }
    lastSweep = now;
  }

  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { allowed: false, retryAfterSeconds: Math.ceil((windowMs - (now - hits[0])) / 1000) };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { allowed: true, retryAfterSeconds: 0 };
}

/** IP-adres van de bezoeker. Vercel zet x-forwarded-for en x-real-ip zelf. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "onbekend";
}
