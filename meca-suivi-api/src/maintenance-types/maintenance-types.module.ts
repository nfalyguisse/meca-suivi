import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { MaintenanceTypesController } from './maintenance-types.controller.js';
import { MaintenanceTypesRepository } from './maintenance-types.repository.js';
import { MaintenanceTypesService } from './maintenance-types.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [MaintenanceTypesController],
  providers: [MaintenanceTypesService, MaintenanceTypesRepository],
  exports: [MaintenanceTypesService],
})
export class MaintenanceTypesModule {}
