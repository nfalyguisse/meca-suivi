import { Module } from '@nestjs/common';
import { MaintenanceTypesModule } from '../maintenance-types/maintenance-types.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { InterventionsController } from './interventions.controller.js';
import { InterventionsRepository } from './interventions.repository.js';
import { InterventionsService } from './interventions.service.js';

@Module({
  imports: [PrismaModule, VehiclesModule, MaintenanceTypesModule],
  controllers: [InterventionsController],
  providers: [InterventionsService, InterventionsRepository],
})
export class InterventionsModule {}
