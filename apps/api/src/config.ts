import crypto from 'crypto';
import { config } from 'dotenv';
import { resolve } from 'path';

export class AppConfig {
  public readonly nodeEnv: string;
  public readonly port: number;
  public readonly databaseUrl: string;
  public readonly jwtSecret: string;
  public readonly baseUrl: string;
  public readonly feUrl: string;
  public readonly smtpHost: string;
  public readonly smtpPort: number;
  public readonly smtpUser: string;
  public readonly smtpPass: string;
  public readonly googleClientId: string;
  public readonly googleClientSecret: string;
  public readonly microsoftClientId: string;
  public readonly microsoftClientSecret: string;
  public readonly supabaseUrl: string;
  public readonly supabaseAnonKey: string;
  public readonly supabaseServiceKey: string;
  public readonly allowedOrigins: string[];
  public readonly allowedImageHosts: string[];

  private static runtimeFallbackSecret: string | null = null;

  constructor() {
    this.nodeEnv = process.env.NODE_ENV || 'development';
    const envFile = this.nodeEnv === 'development' ? '.env' : '.env.production';
    config({ path: resolve(__dirname, `../${envFile}`) });
    config({ path: resolve(__dirname, `../${envFile}.local`), override: true });
    config({ path: resolve(__dirname, `../../../${envFile}`) });
    config({ path: resolve(__dirname, `../../../${envFile}.local`) });

    this.port = this.resolvePort();
    this.databaseUrl = process.env.DATABASE_URL || '';
    this.jwtSecret = this.resolveJwtSecret();
    this.baseUrl = process.env.BASE_URL || `http://127.0.0.1:${this.port}`;
    this.feUrl = process.env.FE_URL || 'http://localhost:3000';
    this.smtpHost = process.env.SMTP_HOST || '';
    this.smtpPort = Number(process.env.SMTP_PORT) || 587;
    this.smtpUser = process.env.SMTP_USER || '';
    this.smtpPass = process.env.SMTP_PASS || '';
    this.googleClientId = process.env.GOOGLE_CLIENT_ID || '';
    this.googleClientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
    this.microsoftClientId = process.env.MICROSOFT_CLIENT_ID || '';
    this.microsoftClientSecret = process.env.MICROSOFT_CLIENT_SECRET || '';
    this.supabaseUrl =
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    this.supabaseAnonKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      '';
    this.supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    this.allowedOrigins = this.buildAllowedOrigins();
    this.allowedImageHosts = this.buildAllowedImageHosts();
  }

  private resolvePort(): number {
    const explicitApiPort = Number(process.env.API_PORT);
    if (Number.isInteger(explicitApiPort) && explicitApiPort > 0) {
      return explicitApiPort;
    }
    const envPort = Number(process.env.PORT);
    if (
      Number.isInteger(envPort) &&
      envPort > 0 &&
      envPort !== 8080 &&
      envPort !== 8000 &&
      envPort !== 3000
    ) {
      return envPort;
    }
    return 8001;
  }

  private resolveJwtSecret(): string {
    const envSecret = process.env.JWT_SECRET?.trim();
    if (envSecret && envSecret !== 'MY_JWT_SECRET') {
      return envSecret;
    }
    if (!AppConfig.runtimeFallbackSecret) {
      AppConfig.runtimeFallbackSecret = crypto.randomBytes(32).toString('hex');
      if (this.nodeEnv === 'production') {
        console.warn(
          '[Config] JWT_SECRET is not set. Using an ephemeral random signing key for this instance.',
        );
      }
    }
    return AppConfig.runtimeFallbackSecret;
  }

  private buildAllowedOrigins(): string[] {
    const candidates = [
      this.feUrl,
      process.env.APP_URL || '',
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ];
    if (this.supabaseUrl) {
      candidates.push(this.supabaseUrl);
    }
    return Array.from(new Set(candidates.filter(Boolean)));
  }

  private buildAllowedImageHosts(): string[] {
    const extra = (process.env.ALLOWED_IMAGE_HOSTS || '')
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    const supabaseHost = this.supabaseUrl
      ? this.extractHostname(this.supabaseUrl)
      : '';

    return Array.from(
      new Set(
        [
          'lh3.googleusercontent.com',
          'googleusercontent.com',
          'api.dicebear.com',
          'picsum.photos',
          'www.google.com',
          supabaseHost,
          ...extra,
        ].filter(Boolean),
      ),
    );
  }

  private extractHostname(rawUrl: string): string {
    try {
      return new URL(rawUrl).hostname.toLowerCase();
    } catch {
      return '';
    }
  }
}

export const appConfig = new AppConfig();
export const NODE_ENV = appConfig.nodeEnv;
export const PORT = appConfig.port;
export const DATABASE_URL = appConfig.databaseUrl;
export const JWT_SECRET = appConfig.jwtSecret;
export const BASE_URL = appConfig.baseUrl;
export const FE_URL = appConfig.feUrl;
export const SMTP_HOST = appConfig.smtpHost;
export const SMTP_PORT = appConfig.smtpPort;
export const SMTP_USER = appConfig.smtpUser;
export const SMTP_PASS = appConfig.smtpPass;
export const GOOGLE_CLIENT_ID = appConfig.googleClientId;
export const GOOGLE_CLIENT_SECRET = appConfig.googleClientSecret;
export const MICROSOFT_CLIENT_ID = appConfig.microsoftClientId;
export const MICROSOFT_CLIENT_SECRET = appConfig.microsoftClientSecret;
