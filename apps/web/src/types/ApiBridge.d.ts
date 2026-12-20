declare module '../../../../api/dist/index' {
  import type { IncomingMessage, ServerResponse } from 'http';
  type ExpressApp = (req: IncomingMessage, res: ServerResponse) => void;
  const app: ExpressApp;
  export default app;
}
