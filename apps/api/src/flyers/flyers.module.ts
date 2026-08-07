import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  FlyerEntity,
  OfferEntity,
  ProductEntity,
  StoreEntity,
} from '../database/entities';
import { ExtractionModule } from '../extraction/extraction.module';
import { MediaModule } from '../media/media.module';
import { StoresModule } from '../stores/stores.module';
import { FlyersController } from './flyers.controller';
import { FlyersService } from './flyers.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FlyerEntity,
      OfferEntity,
      ProductEntity,
      StoreEntity,
    ]),
    ExtractionModule,
    MediaModule,
    StoresModule,
  ],
  controllers: [FlyersController],
  providers: [FlyersService],
  exports: [FlyersService],
})
export class FlyersModule {}
