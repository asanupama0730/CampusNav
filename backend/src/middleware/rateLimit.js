const WINDOW_MS = 60_000;
const MAX_REQUESTS = 300;
const buckets = new Map();

export function apiRateLimit(req, res, next) {
  if (process.env.NODE_ENV !== "production") return next();

  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || "unknown";
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, bucket);
  }
  bucket.count++;

  if (buckets.size > 5000) {
    for (const [ip, item] of buckets) if (item.resetAt <= now) buckets.delete(ip);
  }

  res.setHeader("RateLimit-Limit", String(MAX_REQUESTS));
  res.setHeader("RateLimit-Remaining", String(Math.max(0, MAX_REQUESTS - bucket.count)));
  res.setHeader("RateLimit-Reset", String(Math.ceil((bucket.resetAt - now) / 1000)));
  if (bucket.count > MAX_REQUESTS) {
    return res.status(429).json({ error: "rate-limit-exceeded", retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) });
  }
  next();
}
