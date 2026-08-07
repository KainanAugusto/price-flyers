import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

import type { Environment } from './config/environment';

export function configureApp(
  app: INestApplication,
): ConfigService<Environment, true> {
  const config = app.get(ConfigService<Environment, true>);
  app.useLogger(app.get(Logger));
  app.use(helmet());
  const expressApp = app.getHttpAdapter().getInstance() as Express;
  expressApp.set('trust proxy', 1);
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (
      ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method) &&
      request.header('x-price-flyers-request') !== '1'
    ) {
      response
        .status(403)
        .json({ statusCode: 403, message: 'Cabeçalho de segurança ausente.' });
      return;
    }
    next();
  });
  app.enableCors({
    origin: config.get('APP_ORIGIN', { infer: true }),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      whitelist: true,
    }),
  );
  app.enableShutdownHooks();

  if (config.get('SWAGGER_ENABLED', { infer: true })) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Price Flyers API')
        .setDescription(
          'Upload, review and exact-product price comparison API.',
        )
        .setVersion('1.0.0')
        .build(),
    );
    SwaggerModule.setup('api/docs', app, document);
  }
  return config;
}
