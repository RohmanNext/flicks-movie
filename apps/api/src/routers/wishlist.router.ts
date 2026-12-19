import { Router } from 'express';
import { WishlistController } from '@/controllers/wishlist.controller';
import { AuthMiddleware } from '@/middlewares/auth.middleware';

export class WishlistRouter {
  private readonly router: Router;
  private readonly controller: WishlistController;
  private readonly auth: AuthMiddleware;

  constructor(controller: WishlistController, auth: AuthMiddleware) {
    this.controller = controller;
    this.auth = auth;
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.post(
      '/wishlist',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.addWishlist(req, res),
    );
    this.router.get(
      '/wishlist',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.getWishlist(req, res),
    );
    this.router.delete(
      '/wishlist/:id',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.removeWishlist(req, res),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
