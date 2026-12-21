import type { IncomingMessage, ServerResponse } from 'http';

export type ExpressHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => void;

declare global {
  var __non_webpack_require__: NodeRequire | undefined;
}

export {};

