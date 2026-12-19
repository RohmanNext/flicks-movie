import { Router } from 'express';
import { AuthController } from '@/controllers/auth.controller';
import { AuthMiddleware } from '@/middlewares/auth.middleware';
import { RateLimiter } from '@/middlewares/rateLimiter';

export class AuthRouter {
  private readonly router: Router;
  private readonly controller: AuthController;
  private readonly auth: AuthMiddleware;
  private readonly limiter: RateLimiter;

  constructor(
    controller: AuthController,
    auth: AuthMiddleware,
    limiter: RateLimiter,
  ) {
    this.controller = controller;
    this.auth = auth;
    this.limiter = limiter;
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.get('/config', (req, res) =>
      this.controller.getConfig(req, res),
    );
    this.router.get('/image-proxy', (req, res) =>
      this.controller.proxyImage(req, res),
    );

    this.router.post(
      '/register',
      this.limiter.createRegisterLimiter(),
      (req, res) => this.controller.register(req, res),
    );
    this.router.post(
      '/login',
      this.limiter.createLoginLimiter(),
      (req, res) => this.controller.login(req, res),
    );
    this.router.get('/verify-email', (req, res) =>
      this.controller.verifyEmail(req, res),
    );

    this.router.post(
      '/forgot-password',
      this.limiter.createForgotLimiter(),
      (req, res) => this.controller.forgotPassword(req, res),
    );
    this.router.post('/reset-password', (req, res) =>
      this.controller.resetPassword(req, res),
    );

    this.router.post('/auth/google', (req, res) =>
      this.controller.googleAuth(req, res),
    );
    this.router.post('/auth/supabase', (req, res) =>
      this.controller.supabaseAuth(req, res),
    );

    this.router.delete(
      '/delete-account',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.deleteAccount(req, res),
    );
    this.router.get(
      '/me',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.getMe(req, res),
    );
    this.router.post(
      '/keep-login',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.keepLogin(req, res),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
