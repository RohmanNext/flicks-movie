import { Request, Response, Router } from 'express';
import { MovieController } from '@/controllers/movie.controller';
import { AuthMiddleware } from '@/middlewares/auth.middleware';
import { UploadHelper } from '@/utils/multer';

export class MovieRouter {
  private readonly router: Router;
  private readonly controller: MovieController;
  private readonly auth: AuthMiddleware;
  private readonly uploader: ReturnType<UploadHelper['createUploader']>;

  constructor(
    controller: MovieController,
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
    const adminGuard = this.auth.requireRole('admin', 'superadmin');

    this.router.post(
      '/upload',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      adminGuard,
      this.uploader.fields([
        { name: 'file', maxCount: 1 },
        { name: 'image', maxCount: 1 },
      ]),
      (req: Request, res: Response) => {
        const files = req.files as
          | Record<string, Express.Multer.File[]>
          | undefined;
        const uploadedFile =
          files?.file?.[0] || files?.image?.[0] || req.file;
        if (!uploadedFile) {
          return res
            .status(400)
            .json({ success: false, message: 'No file uploaded' });
        }
        return res.status(200).json({
          success: true,
          data: { url: `/uploads/${uploadedFile.filename}` },
          message: 'File uploaded successfully',
        });
      },
    );

    this.router.get('/movies', (req, res) =>
      this.controller.getMovies(req, res),
    );
    this.router.get('/movies/trending', (req, res) =>
      this.controller.getTrending(req, res),
    );
    this.router.get('/movie/:id', (req, res) =>
      this.controller.getMovieById(req, res),
    );
    this.router.post('/movie/:id/view', (req, res) =>
      this.controller.recordView(req, res),
    );

    this.router.post(
      '/movie',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      adminGuard,
      this.uploader.single('image'),
      (req, res) => this.controller.createMovie(req, res),
    );
    this.router.patch(
      '/movie/:id',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      adminGuard,
      this.uploader.single('image'),
      (req, res) => this.controller.updateMovie(req, res),
    );
    this.router.delete(
      '/movie/:id',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      adminGuard,
      (req, res) => this.controller.deleteMovie(req, res),
    );

    this.router.get('/genres', (req, res) =>
      this.controller.getGenres(req, res),
    );
    this.router.post(
      '/genre',
      (req, res, next) => this.auth.verifyToken(req, res, next),
      adminGuard,
      (req, res) => this.controller.createGenre(req, res),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
