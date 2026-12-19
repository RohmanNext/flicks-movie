import fs from 'fs';
import path from 'path';
import { appConfig } from '@/config';
import prisma from '@/prisma';
import { SupabaseService, supabaseService } from '@/services/SupabaseService';
import type { DatabaseAdapter, UserRecord } from '@/types/BackendTypes';
import { cryptoHelper } from '@/utils/crypto';
import { ImageProxy, imageProxy } from '@/utils/ImageProxy';

export class AuthService {
  private readonly db: DatabaseAdapter;
  private readonly supabase: SupabaseService;
  private readonly proxy: ImageProxy;

  constructor(
    db: DatabaseAdapter = prisma,
    supabase: SupabaseService = supabaseService,
    proxy: ImageProxy = imageProxy,
  ) {
    this.db = db;
    this.supabase = supabase;
    this.proxy = proxy;
  }

  public async getMe(userId: number): Promise<UserRecord | null> {
    return this.db.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        subscriptions: {
          where: { isActive: true },
          include: { package: true },
          take: 1,
        },
        balance: true,
        commissionsEarned: true,
      },
    });
  }

  private async downloadSafeAvatar(
    rawUrl: string | undefined,
    prefix: string,
  ): Promise<string | null> {
    if (!rawUrl) return null;
    try {
      const { buffer } = await this.proxy.fetchImage(rawUrl);
      const filename = `avatar-${prefix}-${Date.now()}.jpg`;
      const uploadDir = process.env.VERCEL
        ? '/tmp/uploads'
        : path.resolve(__dirname, '../../public/uploads');

      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      fs.writeFileSync(path.join(uploadDir, filename), buffer);
      return `/uploads/${filename}`;
    } catch {
      return null;
    }
  }

  private async generateUniqueUsername(email: string): Promise<string> {
    const baseUsername =
      email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '') || 'user';
    let username = baseUsername;
    let counter = 1;
    while (await this.db.user.findUnique({ where: { username } })) {
      username = `${baseUsername}${counter}`;
      counter++;
    }
    return username;
  }

  public async handleGoogleAuth(
    idToken: string,
    isRegister: boolean,
  ): Promise<UserRecord> {
    if (!idToken) {
      throw new Error('Google ID token is required');
    }

    const tokenUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
    const response = await fetch(tokenUrl, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      throw new Error('Invalid Google token');
    }

    const payload = (await response.json()) as {
      sub: string;
      email: string;
      name: string;
      picture?: string;
      aud?: string;
    };

    if (
      appConfig.googleClientId &&
      payload.aud !== appConfig.googleClientId
    ) {
      throw new Error('Client ID mismatch');
    }

    const { sub: googleId, email, name, picture } = payload;
    const avatarPath = await this.downloadSafeAvatar(picture, googleId);

    let user = await this.db.user.findFirst({
      where: { OR: [{ googleId }, { email }] },
    });

    if (user) {
      if (isRegister) {
        throw new Error('Account already registered. Please sign in.');
      }
      if (!user.googleId) {
        user = await this.db.user.update({
          where: { id: user.id },
          data: {
            googleId,
            isVerified: true,
            profile: {
              update: {
                avatar: avatarPath || undefined,
              },
            },
          },
          include: { profile: true },
        });
      }
      return user;
    }

    if (!isRegister) {
      throw new Error('Account not registered. Please sign up first.');
    }

    const username = await this.generateUniqueUsername(email);
    const referralCode = cryptoHelper.generateToken(3).toUpperCase();

    return this.db.user.create({
      data: {
        username,
        email,
        password: cryptoHelper.hashPassword(cryptoHelper.generateToken(16)),
        googleId,
        isVerified: true,
        role: 'user',
        referralCode,
        profile: {
          create: {
            fullName: name || username,
            avatar: avatarPath || undefined,
          },
        },
        balance: {
          create: {
            balance: 0,
          },
        },
      },
      include: { profile: true },
    });
  }

  public async handleSupabaseAuth(accessToken: string): Promise<UserRecord> {
    if (!accessToken) {
      throw new Error('Supabase access token is required');
    }

    const supaUser = await this.supabase.verifyAccessToken(accessToken);
    const email = supaUser.email;
    if (!email) {
      throw new Error('Supabase account has no verified email');
    }

    const existing = await this.db.user.findFirst({
      where: { email },
      include: { profile: true },
    });

    if (existing) {
      return existing;
    }

    const meta = (supaUser.user_metadata || {}) as Record<string, unknown>;
    const fullName =
      typeof meta.full_name === 'string'
        ? meta.full_name
        : typeof meta.name === 'string'
          ? meta.name
          : email.split('@')[0];
    const picture =
      typeof meta.avatar_url === 'string' ? meta.avatar_url : undefined;
    const avatarPath = await this.downloadSafeAvatar(picture, supaUser.id);
    const username = await this.generateUniqueUsername(email);
    const referralCode = cryptoHelper.generateToken(3).toUpperCase();

    return this.db.user.create({
      data: {
        username,
        email,
        password: cryptoHelper.hashPassword(cryptoHelper.generateToken(16)),
        isVerified: true,
        role: 'user',
        referralCode,
        profile: {
          create: {
            fullName,
            avatar: avatarPath || undefined,
          },
        },
        balance: {
          create: {
            balance: 0,
          },
        },
      },
      include: { profile: true },
    });
  }
}

export const authService = new AuthService();
