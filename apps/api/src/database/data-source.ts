import { config } from 'dotenv';
import { join, resolve } from 'node:path';

import { DataSource } from 'typeorm';

import { validateEnvironment } from '../config/environment';
import {
  FlyerEntity,
  OfferEntity,
  ProductEntity,
  StoreEntity,
} from './entities';

for (const path of [
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), '../../.env'),
]) {
  config({ path, quiet: true });
}

const environment = validateEnvironment(process.env);

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: environment.DATABASE_URL,
  entities: [StoreEntity, ProductEntity, FlyerEntity, OfferEntity],
  migrations: [join(__dirname, 'migrations', '*.{js,ts}')],
  migrationsTableName: 'typeorm_migrations',
  synchronize: false,
  logging: environment.NODE_ENV === 'development',
});
