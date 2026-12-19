import { NextFunction, Request, Response } from 'express';
import { jwtHelper, TokenPayload } from '@/utils/jwt';

export interface AuthRequest extends Request {
  user?: TokenPayload;
}

export class AuthMiddleware {
  public verifyToken(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): void {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        res
          .status(401)
          .json({ success: false, message: 'Authentication token not found' });
        return;
      }

      const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : authHeader.trim();

      if (!token) {
        res
          .status(401)
          .json({ success: false, message: 'Authentication token not found' });
        return;
      }

      req.user = jwtHelper.verifyToken(token);
      next();
    } catch {
      res.status(401).json({
        success: false,
        message: 'Invalid or expired authentication token',
      });
    }
  }

  public requireRole(...allowedRoles: string[]) {
    return (req: AuthRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, message: 'Authentication required' });
        return;
      }
      if (!allowedRoles.includes(req.user.role)) {
        res.status(403).json({
          success: false,
          message: 'You do not have permission to perform this action',
        });
        return;
      }
      next();
    };
  }
}

export const authMiddleware = new AuthMiddleware();
export const verifyToken = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => authMiddleware.verifyToken(req, res, next);
export const requireRole = (...roles: string[]) =>
  authMiddleware.requireRole(...roles);
