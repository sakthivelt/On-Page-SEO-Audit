import { Request, Response, NextFunction } from 'express';

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

interface RequestInfo {
  count: number;
  resetTime: number;
}

const requests = new Map<string, RequestInfo>();

export const createRateLimiter = (options: RateLimitOptions) => {
  const { windowMs, maxRequests, message = 'Too many requests' } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const clientId = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();

    const requestInfo = requests.get(clientId);

    if (!requestInfo || now > requestInfo.resetTime) {
      requests.set(clientId, {
        count: 1,
        resetTime: now + windowMs,
      });
      next();
      return;
    }

    if (requestInfo.count >= maxRequests) {
      res.status(429).json({
        success: false,
        error: message,
        retryAfter: Math.ceil((requestInfo.resetTime - now) / 1000),
      });
      return;
    }

    requestInfo.count++;
    next();
  };
};

export const auditRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5, // 5 audits per 15 minutes
  message: 'Too many audit requests. Please try again later.',
});

export const generalRateLimiter = createRateLimiter({
  windowMs: 1 * 60 * 1000, // 1 minute
  maxRequests: 60, // 60 requests per minute
  message: 'Too many requests from this IP. Please try again later.',
});

setInterval(() => {
  const now = Date.now();
  for (const [clientId, requestInfo] of requests.entries()) {
    if (now > requestInfo.resetTime) {
      requests.delete(clientId);
    }
  }
}, 5 * 60 * 1000);