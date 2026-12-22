import type { IncomingMessage, ServerResponse } from 'http';

export default function apiStub(
  _req: IncomingMessage,
  res: ServerResponse,
): void {
  res.statusCode = 503;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      success: false,
      message: 'API bridge is not built yet',
    }),
  );
}
