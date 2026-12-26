import { describe, it, expect, afterEach, vi } from 'vitest';
import { generalLimiter, RATE_LIMIT_RESPONSE, corsMiddleware } from '../security';
import { Request, Response } from 'express';

describe('Local Server Safety & Middleware Infrastructure', () => {
  const originalOrigin = process.env.ALLOWED_ORIGIN;
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.ALLOWED_ORIGIN = originalOrigin;
    process.env.NODE_ENV = originalNodeEnv;
  });

  describe('Rate Limiter configuration', () => {
    it('defines generalLimiter as a middleware function', () => {
      expect(typeof generalLimiter).toBe('function');
    });

    it('provides standardized 429 rate limit response payload', () => {
      expect(RATE_LIMIT_RESPONSE).toEqual({
        error: 'rate_limited',
        message: 'Too many requests. Please wait a few minutes and try again.',
      });
    });
  });

  describe('corsMiddleware', () => {
    it('sets Access-Control-Allow-Origin to * by default when ALLOWED_ORIGIN is not set', () => {
      delete process.env.ALLOWED_ORIGIN;

      const req = {
        headers: { origin: 'https://example.com' },
        method: 'GET',
      } as unknown as Request;

      const headers: Record<string, string> = {};
      const res = {
        setHeader: vi.fn((k: string, v: string) => {
          headers[k.toLowerCase()] = v;
        }),
        getHeader: vi.fn((k: string) => headers[k.toLowerCase()]),
      } as unknown as Response;

      const next = vi.fn();

      corsMiddleware(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(res.setHeader).toHaveBeenCalledWith('Access-Control-Allow-Origin', '*');
    });

    it('restricts Access-Control-Allow-Origin to ALLOWED_ORIGIN when specified', () => {
      process.env.ALLOWED_ORIGIN = 'https://vedis.clinical.ai';

      const req = {
        headers: { origin: 'https://vedis.clinical.ai' },
        method: 'GET',
      } as unknown as Request;

      const headers: Record<string, string> = {};
      const res = {
        setHeader: vi.fn((k: string, v: string) => {
          headers[k.toLowerCase()] = v;
        }),
        getHeader: vi.fn((k: string) => headers[k.toLowerCase()]),
      } as unknown as Response;

      const next = vi.fn();

      corsMiddleware(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(res.setHeader).toHaveBeenCalledWith('Access-Control-Allow-Origin', 'https://vedis.clinical.ai');
    });

    it('logs a console.warn in production if ALLOWED_ORIGIN is not set', () => {
      delete process.env.ALLOWED_ORIGIN;
      process.env.NODE_ENV = 'production';

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const req = {
        headers: { origin: 'https://example.com' },
        method: 'GET',
      } as unknown as Request;

      const res = {
        setHeader: vi.fn(),
        getHeader: vi.fn(),
      } as unknown as Response;

      const next = vi.fn();

      corsMiddleware(req, res, next);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('ALLOWED_ORIGIN is not set in production')
      );
      warnSpy.mockRestore();
    });
  });
});
