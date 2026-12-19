import { Router } from 'express';
import { SampleController } from '@/controllers/sample.controller';

export class SampleRouter {
  private readonly router: Router;
  private readonly controller: SampleController;

  constructor(controller: SampleController) {
    this.controller = controller;
    this.router = Router();
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.get('/', (req, res) => this.controller.getSampleData(req, res));
    this.router.get('/:id', (req, res) =>
      this.controller.getSampleDataById(req, res),
    );
    this.router.post('/', (req, res) =>
      this.controller.createSampleData(req, res),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
