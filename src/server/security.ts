import { Request, Response, NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import cors from 'cors';

export const RATE_LIMIT_RESPONSE = {
  error: 'rate_limited',
  message: 'Too many requests. Please wait a few minutes and try again.',
};

const isProd = process.env.NODE_ENV === 'production';

/**
 * General rate limiter: 120 req in prod, 600 in dev per 15 minutes per IP for local /api routes
 */
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isProd ? 120 : 600,
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  message: RATE_LIMIT_RESPONSE,
  handler: (_req: Request, res: Response) => {
    res.status(429).json(RATE_LIMIT_RESPONSE);
  },
});

let hasWarnedCors = false;
let cachedCorsOriginKey: string | null = null;
let cachedCorsHandler: ReturnType<typeof cors> | null = null;

/**
 * CORS middleware configured via optional ALLOWED_ORIGIN env var.
 * Memoizes the underlying cors() handler per origin config.
 * Defaults to '*' if not specified.
 */
export function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const envOrigin = (process.env.ALLOWED_ORIGIN || '').trim();

  if (!envOrigin) {
    if (process.env.NODE_ENV === 'production' && !hasWarnedCors) {
      console.warn(
        '[VEDIS] Warning: ALLOWED_ORIGIN is not set in production. Defaulting to allow all origins ("*").'
      );
      hasWarnedCors = true;
    }
  }

  const originKey = envOrigin || '*';
  if (!cachedCorsHandler || cachedCorsOriginKey !== originKey) {
    const originOption =
      originKey === '*'
        ? '*'
        : originKey.includes(',')
          ? originKey.split(',').map((o) => o.trim())
          : originKey;
    cachedCorsHandler = cors({ origin: originOption });
    cachedCorsOriginKey = originKey;
  }

  cachedCorsHandler(req, res, next);
}
