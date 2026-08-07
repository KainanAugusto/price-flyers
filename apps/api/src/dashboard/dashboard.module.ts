import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { FlyerEntity, OfferEntity } from '../database/entities';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([FlyerEntity, OfferEntity])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
