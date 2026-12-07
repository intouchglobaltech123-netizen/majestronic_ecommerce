import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

/** Middleware, validation and CORS shared by the server (main.ts) and the e2e tests. */
export function configureApp(app: NestExpressApplication) {
  // Behind the website's /api proxy and the host's load balancer: trust their X-Forwarded-For for client IPs.
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.use(helmet());
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // Browsers reach the API through the website (same origin). Other web origins must be listed explicitly.
  const origins = (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  app.enableCors({ origin: origins.length ? origins : false, credentials: true, allowedHeaders: ['Content-Type', 'X-MZ', 'X-Cart', 'Authorization'] });
  return app;
}
