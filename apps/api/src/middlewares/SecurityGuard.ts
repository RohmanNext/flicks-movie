import { NextFunction, Request, Response } from 'express';

export class SecurityGuard {
  private readonly blockedKeys = new Set([
    '__proto__',
    'constructor',
    'prototype',
  ]);

  private readonly passwordFieldKeys = new Set([
    'password',
    'confirmPassword',
    'currentPassword',
    'newPassword',
  ]);

  private readonly xssPatterns: RegExp[] = [
    /<\s*script\b/i,
    /<\/\s*script\s*>/i,
    /javascript\s*:/i,
    /vbscript\s*:/i,
    /data\s*:\s*text\/html/i,
    /\bon(error|load|click|mouseover|focus|blur)\s*=/i,
    /<\s*iframe\b/i,
    /<\s*object\b/i,
    /<\s*embed\b/i,
  ];

  private readonly sqlInjectionPatterns: RegExp[] = [
    /\bunion\s+(all\s+)?select\b/i,
    /(['"`])\s*or\s*['"`]?\d+['"`]?\s*=\s*['"`]?\d+/i,
    /;\s*(drop|delete|truncate|alter|exec|execute)\s+/i,
    /\b(sleep|benchmark)\s*\(/i,
    /\bwaitfor\s+delay\b/i,
    /\bxp_cmdshell\b/i,
    /\/\*[\s\S]*?\*\//,
  ];

  public hasDangerousXss(value: string): boolean {
    return this.xssPatterns.some((pattern) => pattern.test(value));
  }

  public hasSqlInjection(value: string): boolean {
    return this.sqlInjectionPatterns.some((pattern) => pattern.test(value));
  }

  public inspectValue(
    value: unknown,
    keyName = '',
    depth = 0,
  ): string | null {
    if (depth > 8) {
      return 'Request nesting exceeds security depth limit';
    }

    if (typeof value === 'string') {
      if (this.hasDangerousXss(value)) {
        return `Blocked potentially unsafe XSS payload in ${keyName || 'input'}`;
      }
      if (!this.passwordFieldKeys.has(keyName) && this.hasSqlInjection(value)) {
        return `Blocked potentially unsafe SQL pattern in ${keyName || 'input'}`;
      }
      return null;
    }

    if (Array.isArray(value)) {
      if (value.length > 200) {
        return 'Array payload exceeds allowed bounds';
      }
      for (const item of value) {
        const err = this.inspectValue(item, keyName, depth + 1);
        if (err) return err;
      }
      return null;
    }

    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (this.blockedKeys.has(key)) {
          return 'Blocked prototype pollution attempt';
        }
        const err = this.inspectValue(record[key], key, depth + 1);
        if (err) return err;
      }
    }

    return null;
  }

  public middleware() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const sources: Array<[string, unknown]> = [
        ['query', req.query],
        ['params', req.params],
        ['body', req.body],
      ];

      for (const [, source] of sources) {
        const violation = this.inspectValue(source);
        if (violation) {
          res.status(400).json({ success: false, message: violation });
          return;
        }
      }

      next();
    };
  }

  public static parsePositiveInt(
    raw: unknown,
    min = 1,
    max = Number.MAX_SAFE_INTEGER,
  ): number | null {
    if (typeof raw === 'number') {
      return Number.isInteger(raw) && raw >= min && raw <= max ? raw : null;
    }
    if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
      const parsed = Number.parseInt(raw.trim(), 10);
      return Number.isInteger(parsed) && parsed >= min && parsed <= max
        ? parsed
        : null;
    }
    return null;
  }

  public static parseBoundedNumber(
    raw: unknown,
    min: number,
    max: number,
  ): number | null {
    const num =
      typeof raw === 'string'
        ? Number.parseFloat(raw.replace(/[.,]/g, ''))
        : Number(raw);
    if (!Number.isFinite(num) || num < min || num > max) {
      return null;
    }
    return num;
  }

  public static parseFloatInRange(
    raw: unknown,
    min: number,
    max: number,
  ): number | null {
    const num = typeof raw === 'string' ? Number.parseFloat(raw) : Number(raw);
    if (!Number.isFinite(num) || num < min || num > max) {
      return null;
    }
    return num;
  }

  public static clampPagination(
    rawPage: unknown,
    rawLimit: unknown,
    defaultLimit = 20,
    maxLimit = 100,
  ): { page: number; limit: number; skip: number } {
    const page = SecurityGuard.parsePositiveInt(rawPage, 1, 10_000) ?? 1;
    const limit =
      SecurityGuard.parsePositiveInt(rawLimit, 1, maxLimit) ?? defaultLimit;
    return {
      page,
      limit,
      skip: (page - 1) * limit,
    };
  }
}

export const securityGuard = new SecurityGuard();
