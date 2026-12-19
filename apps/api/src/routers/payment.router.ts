import { Router } from 'express';
import { PaymentController } from '@/controllers/payment.controller';
import { AuthMiddleware } from '@/middlewares/auth.middleware';

export class PaymentRouter {
  private readonly router: Router;
  private readonly controller: PaymentController;
  private readonly auth: AuthMiddleware;

  constructor(controller: PaymentController, auth: AuthMiddleware) {
    this.controller = controller;
    this.auth = auth;
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.get('/packages', (req, res) =>
      this.controller.getPackages(req, res),
    );

    this.router.post(
      '/payment/balance',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.payWithBalance(req, res),
    );
    this.router.post(
      '/payment/topup',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.topup(req, res),
    );
    this.router.post(
      '/payment/withdraw',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.withdraw(req, res),
    );
    this.router.get(
      '/payment/transactions',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.getTransactions(req, res),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
