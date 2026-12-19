import { Router } from 'express';
import { ProfileController } from '@/controllers/profile.controller';
import { AuthMiddleware } from '@/middlewares/auth.middleware';
import { UploadHelper } from '@/utils/multer';

export class ProfileRouter {
  private readonly router: Router;
  private readonly controller: ProfileController;
  private readonly auth: AuthMiddleware;
  private readonly uploader: ReturnType<UploadHelper['createUploader']>;

  constructor(
    controller: ProfileController,
    auth: AuthMiddleware,
    uploadHelper: UploadHelper,
  ) {
    this.controller = controller;
    this.auth = auth;
    this.uploader = uploadHelper.createUploader();
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.get(
      '/',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      (req, res) => this.controller.getProfile(req, res),
    );
    this.router.patch(
      '/',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      this.uploader.single('avatar'),
      (req, res) => this.controller.updateProfile(req, res),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
