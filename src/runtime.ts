import { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
export const metrics = { requests: 0, errors: 0, totalMs: 0 };
export function configure(app: NestExpressApplication) {
  app.disable('x-powered-by');
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = performance.now(),
      requestId = randomUUID();
    res.setHeader('X-Request-ID', requestId);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.on('finish', () => {
      const ms = Math.round(performance.now() - start);
      metrics.requests++;
      metrics.totalMs += ms;
      if (res.statusCode >= 500) metrics.errors++;
      if (process.env.NODE_ENV !== 'test')
        console.log(
          JSON.stringify({
            requestId,
            ms,
            method: req.method,
            status: res.statusCode,
          }),
        );
    });
    next();
  });
  app.enableShutdownHooks();
  const server = app.getHttpServer();
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
}
