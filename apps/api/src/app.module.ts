import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { resolve } from 'node:path';

import { type Environment, validateEnvironment } from './config/environment';
import { DashboardModule } from './dashboard/dashboard.module';
import {
  FlyerEntity,
  OfferEntity,
  ProductEntity,
  StoreEntity,
} from './database/entities';
import { ExtractionModule } from './extraction/extraction.module';
import { FlyersModule } from './flyers/flyers.module';
import { HealthController } from './health/health.controller';
import { ProductsModule } from './products/products.module';
import { StoresModule } from './stores/stores.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: [
        resolve(process.cwd(), '.env'),
        resolve(process.cwd(), '../../.env'),
      ],
      validate: validateEnvironment,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.x-api-key',
            'req.body.file',
            'req.body.dataBase64',
          ],
          censor: '[REDACTED]',
        },
      },
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => ({
        type: 'postgres' as const,
        url: config.get('DATABASE_URL', { infer: true }),
        entities: [StoreEntity, ProductEntity, FlyerEntity, OfferEntity],
        synchronize: false,
        logging: config.get('NODE_ENV', { infer: true }) === 'development',
      }),
    }),
    ExtractionModule,
    StoresModule,
    ProductsModule,
    FlyersModule,
    DashboardModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
