import jwt from 'jsonwebtoken';
import { appConfig } from '@/config';

export interface TokenPayload {
  id: number;
  email: string;
  username: string;
  role: string;
}

export class JwtHelper {
  private readonly secret: string;

  constructor(secret = appConfig.jwtSecret) {
    this.secret = secret;
  }

  public createToken(payload: TokenPayload, keepLogin = false): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: keepLogin ? '8h' : '1d',
      algorithm: 'HS256',
    });
  }

  public verifyToken(token: string): TokenPayload {
    const decoded = jwt.verify(token, this.secret, {
      algorithms: ['HS256'],
    });
    if (typeof decoded === 'string' || !decoded || typeof decoded.id !== 'number') {
      throw new Error('Invalid token payload');
    }
    return {
      id: decoded.id,
      email: String(decoded.email || ''),
      username: String(decoded.username || ''),
      role: String(decoded.role || 'user'),
    };
  }
}

export const jwtHelper = new JwtHelper();
export const createToken = (payload: TokenPayload, keepLogin = false): string =>
  jwtHelper.createToken(payload, keepLogin);
