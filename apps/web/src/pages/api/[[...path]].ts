import fs from 'fs';
import path from 'path';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ExpressHandler } from '@/types/ApiBridge';

let cachedApp: ExpressHandler | null = null;

function loadApiApp(): ExpressHandler | null {
  if (cachedApp) {
    return cachedApp;
  }

  const apiPaths = [
    path.resolve(process.cwd(), '../api/dist/index.js'),
    path.resolve(process.cwd(), 'apps/api/dist/index.js'),
    path.resolve(__dirname, '../../../../api/dist/index.js'),
    path.resolve(__dirname, '../../../../../api/dist/index.js'),
  ];

  const entryPath = apiPaths.find((filePath) => fs.existsSync(filePath));
  if (!entryPath) {
    return null;
  }

  const runtimeRequire =
    typeof globalThis.__non_webpack_require__ === 'function'
      ? globalThis.__non_webpack_require__
      : require;
  const loaded = runtimeRequire(entryPath) as
    | ExpressHandler
    | { default?: ExpressHandler };
  const resolved = typeof loaded === 'function' ? loaded : loaded?.default;

  if (typeof resolved !== 'function') {
    return null;
  }

  cachedApp = resolved;
  return cachedApp;
}

export const config = {
  api: {
    bodyParser: false,
    externalResolver: true,
  },
};

export default function apiHandler(
  req: NextApiRequest,
  res: NextApiResponse,
): void {
  const expressApp = loadApiApp();
  if (!expressApp) {
    res.status(503).json({
      success: false,
      message: 'API bridge is not built yet',
    });
    return;
  }

  expressApp(req, res);
}

