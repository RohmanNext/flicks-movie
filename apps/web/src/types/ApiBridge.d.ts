declare module 'flicks-api-dist' {
  import type { IncomingMessage, ServerResponse } from 'http';
  type ExpressHandler = (req: IncomingMessage, res: ServerResponse) => void;
  const app: ExpressHandler;
  export default app;
}
