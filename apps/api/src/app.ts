import compression from 'compression';
import cors from 'cors';
import express, {
  Express,
  json,
  NextFunction,
  Request,
  Response,
  urlencoded,
} from 'express';
import helmet from 'helmet';
import { appConfig } from '@/config';
import { AuthController } from '@/controllers/auth.controller';
import { MovieController } from '@/controllers/movie.controller';
import { PaymentController } from '@/controllers/payment.controller';
import { ProfileController } from '@/controllers/profile.controller';
import { SampleController } from '@/controllers/sample.controller';
import { WishlistController } from '@/controllers/wishlist.controller';
import { AuthMiddleware } from '@/middlewares/auth.middleware';
import { RateLimiter } from '@/middlewares/rateLimiter';
import { SecurityGuard } from '@/middlewares/SecurityGuard';
import prisma from '@/prisma';
import { AuthRouter } from '@/routers/auth.router';
import { MovieRouter } from '@/routers/movie.router';
import { PaymentRouter } from '@/routers/payment.router';
import { ProfileRouter } from '@/routers/profile.router';
import { SampleRouter } from '@/routers/sample.router';
import { WishlistRouter } from '@/routers/wishlist.router';
import { AuthService } from '@/services/auth.service';
import { MovieService } from '@/services/movie.service';
import { SupabaseService } from '@/services/SupabaseService';
import { emailService } from '@/utils/email';
import { ImageProxy } from '@/utils/ImageProxy';
import { jwtHelper } from '@/utils/jwt';
import { uploadHelper } from '@/utils/multer';

export default class App {
  private readonly app: Express;
  private readonly authMiddleware: AuthMiddleware;
  private readonly rateLimiter: RateLimiter;
  private readonly securityGuard: SecurityGuard;

  constructor() {
    this.app = express();
    this.authMiddleware = new AuthMiddleware();
    this.rateLimiter = new RateLimiter();
    this.securityGuard = new SecurityGuard();

    this.app.set('trust proxy', 1);
    this.app.set('json spaces', 2);
    this.app.disable('x-powered-by');

    this.configure();
    this.routes();
    this.handleError();
  }

  private configure(): void {
    this.app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: [
              "'self'",
              "'unsafe-inline'",
              'https://accounts.google.com',
              'https://www.youtube.com',
            ],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: [
              "'self'",
              'data:',
              'blob:',
              'https://lh3.googleusercontent.com',
              'https://*.googleusercontent.com',
              'https://api.dicebear.com',
              'https://picsum.photos',
              'https://www.google.com',
              'https://*.supabase.co',
            ],
            frameSrc: [
              "'self'",
              'https://www.youtube.com',
              'https://accounts.google.com',
            ],
            connectSrc: [
              "'self'",
              'https://oauth2.googleapis.com',
              'https://*.supabase.co',
            ],
            upgradeInsecureRequests:
              appConfig.nodeEnv === 'production' ? [] : null,
          },
        },
        crossOriginResourcePolicy: { policy: 'cross-origin' },
        hsts: {
          maxAge: 31536000,
          includeSubDomains: true,
          preload: true,
        },
        xssFilter: true,
      }),
    );

    this.app.use(compression());

    this.app.use(
      cors({
        origin: (origin, callback) => {
          if (!origin) {
            callback(null, true);
            return;
          }
          let isAllowed = appConfig.allowedOrigins.includes(origin);
          if (!isAllowed) {
            try {
              const parsed = new URL(origin);
              isAllowed =
                parsed.protocol === 'https:' &&
                (parsed.hostname.endsWith('.vercel.app') ||
                  parsed.hostname.endsWith('.run.app'));
            } catch {
              isAllowed = false;
            }
          }
          callback(null, isAllowed);
        },
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      }),
    );

    this.app.use('/api', this.rateLimiter.createGlobalLimiter());
    this.app.use(json({ limit: '10kb' }));
    this.app.use(urlencoded({ extended: true, limit: '10kb' }));
    this.app.use('/api', this.securityGuard.middleware());

    this.app.use(
      '/uploads',
      express.static(uploadHelper.getUploadDir(), {
        maxAge: '1d',
        etag: true,
      }),
    );
  }

  private routes(): void {
    const supabase = new SupabaseService();
    const proxy = new ImageProxy();
    const authService = new AuthService(prisma, supabase, proxy);
    const movieService = new MovieService(prisma);

    const sampleController = new SampleController();
    const authController = new AuthController(
      prisma,
      authService,
      jwtHelper,
      emailService,
      proxy,
    );
    const movieController = new MovieController(prisma, movieService);
    const wishlistController = new WishlistController(prisma);
    const paymentController = new PaymentController(prisma);
    const profileController = new ProfileController(prisma);

    const sampleRouter = new SampleRouter(sampleController);
    const authRouter = new AuthRouter(
      authController,
      this.authMiddleware,
      this.rateLimiter,
    );
    const movieRouter = new MovieRouter(
      movieController,
      this.authMiddleware,
      uploadHelper,
    );
    const wishlistRouter = new WishlistRouter(
      wishlistController,
      this.authMiddleware,
    );
    const paymentRouter = new PaymentRouter(
      paymentController,
      this.authMiddleware,
    );
    const profileRouter = new ProfileRouter(
      profileController,
      this.authMiddleware,
      uploadHelper,
    );

    this.app.get('/api', (_req: Request, res: Response) => {
      res.send({
        success: true,
        message: 'Movie API is running',
        data: {
          supabase: supabase.isConfigured(),
        },
      });
    });

    this.app.use('/api/samples', sampleRouter.getRouter());
    this.app.use('/api', authRouter.getRouter());
    this.app.use('/api', movieRouter.getRouter());
    this.app.use('/api', wishlistRouter.getRouter());
    this.app.use('/api', paymentRouter.getRouter());
    this.app.use('/api/profile', profileRouter.getRouter());
  }

  private handleError(): void {
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        res.status(404).send({
          success: false,
          message: 'API endpoint not found',
        });
      } else {
        next();
      }
    });

    this.app.use(
      (err: unknown, req: Request, res: Response, next: NextFunction) => {
        if (!req.path.startsWith('/api')) {
          next();
          return;
        }

        const typedErr = err as {
          type?: string;
          status?: number;
          message?: string;
        };

        if (typedErr?.type === 'entity.too.large') {
          res.status(413).send({
            success: false,
            message: 'Payload exceeds maximum allowed size of 10KB',
          });
          return;
        }

        if (err instanceof SyntaxError && 'body' in err) {
          res.status(400).send({
            success: false,
            message: 'Invalid JSON request payload',
          });
          return;
        }

        console.error('API Error:', err);
        const status =
          typeof typedErr?.status === 'number' ? typedErr.status : 500;
        const message =
          appConfig.nodeEnv === 'production' && status >= 500
            ? 'Internal Server Error'
            : typedErr?.message || 'Internal Server Error';

        res.status(status).send({ success: false, message });
      },
    );
  }

  public getExpressApp(): Express {
    return this.app;
  }

  public start(): void {
    const port = appConfig.port;
    this.app.listen(port, () => {
      console.log(`  [API] Ready on http://127.0.0.1:${port}`);
    });
  }
}
