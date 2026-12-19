import { Request, Response } from 'express';
import { appConfig } from '@/config';
import type { AuthRequest } from '@/middlewares/auth.middleware';
import { SecurityGuard } from '@/middlewares/SecurityGuard';
import prisma from '@/prisma';
import { AuthService, authService } from '@/services/auth.service';
import type { DatabaseAdapter, UserRecord } from '@/types/BackendTypes';
import { cryptoHelper } from '@/utils/crypto';
import { emailService, EmailService } from '@/utils/email';
import { ImageProxy, imageProxy } from '@/utils/ImageProxy';
import { jwtHelper, JwtHelper } from '@/utils/jwt';

export interface SafeUserResponse {
  id: number;
  fullName: string | null;
  username: string;
  email: string;
  role: string;
  avatar: string | null;
  phoneNumber: string | null;
  city: string | null;
  country: string | null;
  referralCode: string | null;
  createdAt: Date;
}

export class AuthController {
  private readonly db: DatabaseAdapter;
  private readonly service: AuthService;
  private readonly jwt: JwtHelper;
  private readonly mailer: EmailService;
  private readonly proxy: ImageProxy;

  constructor(
    db: DatabaseAdapter = prisma,
    service: AuthService = authService,
    jwt: JwtHelper = jwtHelper,
    mailer: EmailService = emailService,
    proxy: ImageProxy = imageProxy,
  ) {
    this.db = db;
    this.service = service;
    this.jwt = jwt;
    this.mailer = mailer;
    this.proxy = proxy;
  }

  private toSafeUser(user: UserRecord): SafeUserResponse {
    const profile = user.profile || null;
    return {
      id: user.id,
      fullName: profile?.fullName || null,
      username: user.username,
      email: user.email,
      role: user.role,
      avatar: profile?.avatar || null,
      phoneNumber: profile?.phoneNumber || null,
      city: profile?.city || null,
      country: profile?.country || null,
      referralCode: user.referralCode || null,
      createdAt: user.createdAt,
    };
  }

  public async getConfig(_req: Request, res: Response): Promise<Response> {
    return res.status(200).send({
      success: true,
      data: {
        googleClientId: appConfig.googleClientId,
        microsoftClientId: appConfig.microsoftClientId,
        supabaseConfigured: Boolean(
          appConfig.supabaseUrl && appConfig.supabaseAnonKey,
        ),
      },
      message: 'success',
    });
  }

  public async proxyImage(req: Request, res: Response): Promise<Response> {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      return res
        .status(400)
        .json({ success: false, message: 'Image URL is required' });
    }
    try {
      const { buffer, contentType } = await this.proxy.fetchImage(rawUrl);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      return res.status(200).send(buffer);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Image proxy blocked request';
      return res.status(400).json({ success: false, message });
    }
  }

  public async register(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as Record<string, unknown>;
      const fullName =
        typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const username =
        typeof body.username === 'string' ? body.username.trim() : '';
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password =
        typeof body.password === 'string' ? body.password : '';
      const referralCode =
        typeof body.referralCode === 'string' ? body.referralCode.trim() : '';

      if (!fullName || !username || !email || !password) {
        return res
          .status(400)
          .send({ success: false, message: 'All fields are required' });
      }
      if (password.length < 6) {
        return res.status(400).send({
          success: false,
          message: 'Password must be at least 6 characters',
        });
      }

      const existingEmail = await this.db.user.findFirst({ where: { email } });
      if (existingEmail) {
        return res
          .status(409)
          .send({ success: false, message: 'Email is already registered' });
      }

      const existingUsername = await this.db.user.findFirst({
        where: { username },
      });
      if (existingUsername) {
        return res
          .status(409)
          .send({ success: false, message: 'Username is already taken' });
      }

      const hashedPassword = cryptoHelper.hashPassword(password);
      // Public self-registration must never escalate privileges to admin/superadmin
      const targetRole = 'user';
      const smtpConfigured = Boolean(appConfig.smtpUser && appConfig.smtpPass);

      const myReferralCode = cryptoHelper.generateToken(3).toUpperCase();

      let referredById: number | null = null;
      if (referralCode) {
        const referrer = await this.db.user.findUnique({
          where: { referralCode },
        });
        if (referrer && referrer.role === 'user') {
          referredById = referrer.id;
        }
      }

      const verifyToken = cryptoHelper.generateToken();
      const verifyTokenExpiry = new Date(Date.now() + 20 * 60 * 1000);

      const user = await this.db.user.create({
        data: {
          username,
          email,
          password: hashedPassword,
          isVerified: !smtpConfigured,
          role: targetRole,
          referralCode: myReferralCode,
          referredById,
          token: verifyToken,
          verifyTokenExpiry,
          profile: { create: { fullName } },
          balance: { create: { balance: 0 } },
        },
        include: { profile: true },
      });

      await this.mailer.sendEmail(
        email,
        'Verify Email - Flicks Movie',
        'VerifyEmail',
        { email: user.email, token: verifyToken },
      );

      return res.status(201).send({
        success: true,
        message: smtpConfigured
          ? 'Registration successful. Please check your email to verify your account.'
          : 'Registration successful. You can now sign in.',
        data: this.toSafeUser(user),
      });
    } catch (err) {
      console.error('Register error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to register user' });
    }
  }

  public async verifyEmail(req: Request, res: Response): Promise<Response | void> {
    try {
      const token =
        typeof req.query.token === 'string' ? req.query.token : '';
      if (!token) {
        return res
          .status(400)
          .send({ success: false, message: 'Invalid verification token' });
      }

      const user = await this.db.user.findFirst({ where: { token } });
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Verification token not found or already used',
        });
      }

      if (user.verifyTokenExpiry && user.verifyTokenExpiry < new Date()) {
        return res.status(400).json({
          success: false,
          message: 'Verification link expired. Please register again.',
        });
      }

      await this.db.user.update({
        where: { id: user.id },
        data: {
          isVerified: true,
          token: null,
          verifyTokenExpiry: null,
        },
      });

      return res.redirect(`${appConfig.feUrl}/login?verified=true`);
    } catch (err) {
      console.error('Verify email error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to verify email' });
    }
  }

  public async login(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as Record<string, unknown>;
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password =
        typeof body.password === 'string' ? body.password : '';
      const keepLogin = Boolean(body.keepLogin);

      if (!email || !password) {
        return res.status(400).send({
          success: false,
          message: 'Email and password are required',
        });
      }

      const user = await this.db.user.findFirst({
        where: { email },
        include: { profile: true },
      });

      if (!user) {
        return res
          .status(401)
          .send({ success: false, message: 'Invalid email or password' });
      }

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        const diffMs = user.lockedUntil.getTime() - Date.now();
        const minutesLeft = Math.max(1, Math.ceil(diffMs / 60000));
        return res.status(429).send({
          success: false,
          message: `Account temporarily locked due to too many failed attempts. Try again in ${minutesLeft} minute(s).`,
        });
      }

      const isMatch = cryptoHelper.comparePassword(password, user.password);
      if (!isMatch) {
        const newAttempts = user.loginAttempts + 1;
        const updateData: Record<string, unknown> = {
          loginAttempts: newAttempts,
        };

        if (newAttempts >= 10) {
          updateData.lockedUntil = new Date(Date.now() + 60 * 1000);
          updateData.loginAttempts = 0;
        }

        await this.db.user.update({
          where: { id: user.id },
          data: updateData,
        });

        if (newAttempts >= 10) {
          return res.status(429).send({
            success: false,
            message:
              'Too many failed attempts. Your account has been locked for 1 minute.',
          });
        }

        return res.status(401).send({
          success: false,
          message: `Invalid email or password. Attempts remaining: ${10 - newAttempts}`,
        });
      }

      const smtpConfigured = Boolean(appConfig.smtpUser && appConfig.smtpPass);
      if (smtpConfigured && !user.isVerified) {
        return res.status(403).send({
          success: false,
          message: 'Please verify your email address before signing in.',
        });
      }

      await this.db.user.update({
        where: { id: user.id },
        data: { loginAttempts: 0, lockedUntil: null },
      });

      const jwtToken = this.jwt.createToken(
        {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        },
        keepLogin,
      );

      return res.status(200).send({
        success: true,
        message: 'Login successful',
        data: {
          token: jwtToken,
          user: this.toSafeUser(user),
        },
      });
    } catch (err) {
      console.error('Login error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to sign in' });
    }
  }

  public async forgotPassword(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as Record<string, unknown>;
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!email) {
        return res
          .status(400)
          .send({ success: false, message: 'Email is required' });
      }

      const user = await this.db.user.findUnique({ where: { email } });
      if (user) {
        const resetToken = cryptoHelper.generateToken();
        const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);

        await this.db.user.update({
          where: { id: user.id },
          data: { resetToken, resetTokenExpiry },
        });

        const resetLink = `${appConfig.feUrl}/reset-password?token=${resetToken}`;
        await this.mailer.sendEmail(
          email,
          'Reset Password - Flicks Movie',
          'ResetPass',
          { email: user.email, token: resetToken, urlLink: resetLink },
        );
      }

      return res.status(200).send({
        success: true,
        data: null,
        message:
          'If that email is registered, password reset instructions have been sent.',
      });
    } catch (err) {
      console.error('Forgot password error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to send reset email' });
    }
  }

  public async resetPassword(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as Record<string, unknown>;
      const token = typeof body.token === 'string' ? body.token : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!token || !password) {
        return res.status(400).send({
          success: false,
          message: 'Reset token and new password are required',
        });
      }

      if (password.length < 6) {
        return res.status(400).send({
          success: false,
          message: 'Password must be at least 6 characters',
        });
      }

      const user = await this.db.user.findFirst({
        where: {
          resetToken: token,
          resetTokenExpiry: { gt: new Date() },
        },
      });

      if (!user) {
        return res.status(400).send({
          success: false,
          message: 'Invalid or expired reset token',
        });
      }

      const hashedPassword = cryptoHelper.hashPassword(password);
      await this.db.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          resetToken: null,
          resetTokenExpiry: null,
          loginAttempts: 0,
          lockedUntil: null,
        },
      });

      return res.status(200).send({
        success: true,
        data: null,
        message: 'Password reset successful. Please sign in.',
      });
    } catch (err) {
      console.error('Reset password error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to reset password' });
    }
  }

  public async googleAuth(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as Record<string, unknown>;
      const idToken = typeof body.idToken === 'string' ? body.idToken : '';
      const isRegister = Boolean(body.isRegister);
      const keepLogin = Boolean(body.keepLogin);

      const user = await this.service.handleGoogleAuth(idToken, isRegister);
      const jwtToken = this.jwt.createToken(
        {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        },
        keepLogin,
      );

      return res.status(200).send({
        success: true,
        message: 'Google authentication successful',
        data: {
          token: jwtToken,
          user: this.toSafeUser(user),
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google authentication failed';
      return res.status(400).send({ success: false, message });
    }
  }

  public async supabaseAuth(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as Record<string, unknown>;
      const accessToken =
        typeof body.accessToken === 'string' ? body.accessToken : '';
      const keepLogin = Boolean(body.keepLogin);

      const user = await this.service.handleSupabaseAuth(accessToken);
      const jwtToken = this.jwt.createToken(
        {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        },
        keepLogin,
      );

      return res.status(200).send({
        success: true,
        message: 'Supabase authentication successful',
        data: {
          token: jwtToken,
          user: this.toSafeUser(user),
        },
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Supabase authentication failed';
      return res.status(401).send({ success: false, message });
    }
  }

  public async keepLogin(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const decoded = req.user;
      if (!decoded?.id) {
        return res
          .status(401)
          .send({ success: false, message: 'Invalid token payload' });
      }

      const user = await this.service.getMe(decoded.id);
      if (!user) {
        return res
          .status(404)
          .send({ success: false, message: 'User not found' });
      }

      const token = this.jwt.createToken(
        {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        },
        true,
      );

      return res.status(200).send({
        success: true,
        message: 'Token refreshed',
        data: {
          token,
          user: this.toSafeUser(user),
          subscription: user.subscriptions?.[0] || null,
          balance: user.balance?.balance || 0,
        },
      });
    } catch (err) {
      console.error('Keep login error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to refresh token' });
    }
  }

  public async deleteAccount(
    req: AuthRequest,
    res: Response,
  ): Promise<Response> {
    try {
      const actor = req.user;
      if (!actor?.id) {
        return res
          .status(401)
          .json({ success: false, message: 'Authentication required' });
      }

      const body = req.body as Record<string, unknown>;
      const requestedId =
        body.id !== undefined
          ? SecurityGuard.parsePositiveInt(body.id, 1, 1_000_000_000)
          : actor.id;

      if (requestedId === null) {
        return res.status(400).json({ success: false, message: 'Invalid ID' });
      }

      if (actor.id !== requestedId && actor.role !== 'superadmin') {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to delete this account',
        });
      }

      const user = await this.db.user.findUnique({ where: { id: requestedId } });
      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: 'User not found' });
      }

      await this.db.user.delete({ where: { id: requestedId } });

      return res
        .status(200)
        .json({ success: true, message: 'Account permanently deleted' });
    } catch (err) {
      console.error('Delete account error:', err);
      return res
        .status(500)
        .json({ success: false, message: 'Failed to delete account' });
    }
  }

  public async getMe(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const user = await this.service.getMe(userId);
      if (!user) {
        return res
          .status(404)
          .send({ success: false, message: 'User not found' });
      }

      return res.status(200).send({
        success: true,
        message: 'success',
        data: {
          ...this.toSafeUser(user),
          subscription: user.subscriptions?.[0] || null,
          balance: user.balance?.balance || 0,
          referralCode: user.referralCode,
          commissions: user.commissionsEarned || [],
        },
      });
    } catch (err) {
      console.error('Get me error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch user profile' });
    }
  }
}
