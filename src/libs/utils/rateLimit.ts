import { NextFunction, Request, Response } from "express";

/**
 * Small in-memory limiter: at most `max` requests per `windowMs` from one IP.
 * Enough to stop a form being flooded from one machine; with several server
 * instances each keeps its own count.
 */
export function rateLimit({ windowMs, max, message }: { windowMs: number; max: number; message: string }) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= max) {
      res.setHeader("Retry-After", Math.ceil((windowMs - (now - recent[0])) / 1000));
      res.status(429).json({ code: 429, message });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) {
      for (const [ip, times] of hits) {
        if (times.every((time) => now - time >= windowMs)) hits.delete(ip);
      }
    }
    next();
  };
}
