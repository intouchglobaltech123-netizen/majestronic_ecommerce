import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configureApp } from './setup.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  configureApp(app);
  app.enableShutdownHooks();

  if (process.env.SWAGGER !== 'off') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('MAJESTRONICZ API')
        .setDescription('Store backend. Browsers authenticate with the mz_session cookie (send X-MZ: 1 on writes); apps use Authorization: Bearer <token> from /api/auth/login.')
        .setVersion('1.0')
        .addBearerAuth({ type: 'http', scheme: 'bearer', description: 'Token from POST /api/auth/login (field "token")' })
        .addCookieAuth('mz_session')
        // CSRF header required on writes without a Bearer token; pre-filled so "Try it out" works
        .addGlobalParameters({ in: 'header', name: 'X-MZ', required: false, schema: { type: 'string', default: '1' }, description: 'Send 1 on POST/PUT/PATCH/DELETE (not needed with a Bearer token)' })
        .build(),
    );
    SwaggerModule.setup('docs', app, doc);
  }

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  new Logger('Bootstrap').log(`API listening on http://localhost:${port}/api (docs at /docs)`);
}
await bootstrap();
