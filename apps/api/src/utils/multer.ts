import crypto from 'crypto';
import { Request } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';

export class UploadHelper {
  private readonly uploadDir: string;
  private readonly allowedMimeTypes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
  ]);
  private readonly allowedExtensions = new Set([
    '.jpg',
    '.jpeg',
    '.png',
    '.webp',
    '.gif',
  ]);

  constructor() {
    this.uploadDir = process.env.VERCEL
      ? '/tmp/uploads'
      : path.resolve(__dirname, '../../public/uploads');
  }

  public createUploader(): multer.Multer {
    const storage = multer.diskStorage({
      destination: (_req, _file, cb) => {
        if (!fs.existsSync(this.uploadDir)) {
          fs.mkdirSync(this.uploadDir, { recursive: true });
        }
        cb(null, this.uploadDir);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(path.basename(file.originalname)).toLowerCase();
        const safeExt = this.allowedExtensions.has(ext) ? ext : '.png';
        cb(null, `${crypto.randomUUID()}${safeExt}`);
      },
    });

    const fileFilter = (
      _req: Request,
      file: Express.Multer.File,
      cb: multer.FileFilterCallback,
    ): void => {
      const ext = path.extname(path.basename(file.originalname)).toLowerCase();
      if (
        this.allowedMimeTypes.has(file.mimetype) &&
        this.allowedExtensions.has(ext)
      ) {
        cb(null, true);
        return;
      }
      cb(
        new Error(
          'Only image files (JPEG, JPG, PNG, WebP, GIF) are allowed',
        ),
      );
    };

    return multer({
      storage,
      fileFilter,
      limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
      },
    });
  }

  public getUploadDir(): string {
    return this.uploadDir;
  }
}

export const uploadHelper = new UploadHelper();
export const upload = uploadHelper.createUploader();
