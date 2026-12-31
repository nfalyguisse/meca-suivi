import { Module } from '@nestjs/common';
import { MaintenanceTypesModule } from '../maintenance-types/maintenance-types.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { MaintenanceRulesController } from './maintenance-rules.controller.js';
import { MaintenanceRulesRepository } from './maintenance-rules.repository.js';
import { MaintenanceRulesService } from './maintenance-rules.service.js';

@Module({
  imports: [PrismaModule, MaintenanceTypesModule],
  controllers: [MaintenanceRulesController],
  providers: [MaintenanceRulesService, MaintenanceRulesRepository],
})
export class MaintenanceRulesModule {}
