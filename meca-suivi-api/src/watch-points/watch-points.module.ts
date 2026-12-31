import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { WatchPointsController } from './watch-points.controller.js';
import { WatchPointsRepository } from './watch-points.repository.js';
import { WatchPointsService } from './watch-points.service.js';

@Module({
  imports: [PrismaModule, VehiclesModule],
  controllers: [WatchPointsController],
  providers: [WatchPointsService, WatchPointsRepository],
})
export class WatchPointsModule {}
