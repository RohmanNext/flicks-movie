import type { NextApiRequest, NextApiResponse } from 'next';
import expressApp from 'flicks-api-dist';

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
  expressApp(req, res);
}
