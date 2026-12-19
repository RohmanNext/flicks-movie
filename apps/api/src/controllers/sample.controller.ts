import { Request, Response } from 'express';
import { SecurityGuard } from '@/middlewares/SecurityGuard';

export class SampleController {
  public async getSampleData(_req: Request, res: Response): Promise<Response> {
    return res
      .status(200)
      .json({ success: true, data: [], message: 'Sample endpoint is active' });
  }

  public async getSampleDataById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = SecurityGuard.parsePositiveInt(req.params.id, 1, 1_000_000_000);
    if (id === null) {
      return res
        .status(400)
        .json({ success: false, message: 'Invalid sample ID' });
    }
    return res
      .status(200)
      .json({ success: true, data: { id }, message: 'Sample by ID' });
  }

  public async createSampleData(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 120) {
      return res
        .status(400)
        .json({ success: false, message: 'Valid name is required (1-120 chars)' });
    }
    return res
      .status(201)
      .json({ success: true, data: { name }, message: 'Sample created' });
  }
}
