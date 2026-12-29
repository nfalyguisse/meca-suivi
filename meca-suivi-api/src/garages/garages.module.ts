import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { GaragesController } from './garages.controller.js';
import { GaragesRepository } from './garages.repository.js';
import { GaragesService } from './garages.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [GaragesController],
  providers: [GaragesService, GaragesRepository],
  exports: [GaragesService],
})
export class GaragesModule {}
