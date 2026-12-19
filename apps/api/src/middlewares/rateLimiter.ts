import { Request } from 'express';
import {
  ipKeyGenerator,
  rateLimit,
  RateLimitRequestHandler,
} from 'express-rate-limit';

export class RateLimiter {
  private readonly defaultMessage = {
    success: false,
    message: 'Too many requests, please try again later.',
  };

  private getClientIp(req: Request): string {
    return ipKeyGenerator(req.ip || req.socket.remoteAddress || '127.0.0.1');
  }

  private extractBodyEmail(req: Request): string {
    if (
      req.body &&
      typeof req.body === 'object' &&
      'email' in req.body &&
      typeof (req.body as Record<string, unknown>).email === 'string'
    ) {
      return ((req.body as Record<string, unknown>).email as string)
        .trim()
        .toLowerCase();
    }
    return '';
  }

  public createGlobalLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      keyGenerator: (req: Request) => this.getClientIp(req),
      standardHeaders: true,
      legacyHeaders: false,
      message: this.defaultMessage,
    });
  }

  public createRegisterLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 5 * 60 * 1000,
      max: 20,
      keyGenerator: (req: Request) => this.getClientIp(req),
      standardHeaders: true,
      legacyHeaders: false,
      message: this.defaultMessage,
    });
  }

  public createLoginLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 5 * 60 * 1000,
      max: 30,
      keyGenerator: (req: Request) =>
        `${this.getClientIp(req)}_${this.extractBodyEmail(req)}`,
      standardHeaders: true,
      legacyHeaders: false,
      message: this.defaultMessage,
    });
  }

  public createForgotLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 5 * 60 * 1000,
      max: 10,
      keyGenerator: (req: Request) =>
        `${this.getClientIp(req)}_${this.extractBodyEmail(req)}`,
      standardHeaders: true,
      legacyHeaders: false,
      message: this.defaultMessage,
    });
  }
}

export const rateLimiter = new RateLimiter();
export const globalLimiter = rateLimiter.createGlobalLimiter();
export const registerLimiter = rateLimiter.createRegisterLimiter();
export const loginLimiter = rateLimiter.createLoginLimiter();
export const forgotPasswordLimiter = rateLimiter.createForgotLimiter();
