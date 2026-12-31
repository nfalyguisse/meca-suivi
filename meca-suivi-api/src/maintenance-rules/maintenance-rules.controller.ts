import { Can } from '@nestjs/authorization';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
} from '@nestjs/common';
import { GaragePolicy, targetGarage } from '../garages/garage.policy.js';
import { garageIdSchema } from '../garages/garages.schemas.js';
import { maintenanceTypeIdSchema } from '../maintenance-types/maintenance-types.schemas.js';
import {
  maintenanceRuleSchema,
  type MaintenanceRuleSettings,
} from './maintenance-rules.schemas.js';
import {
  MaintenanceRulesService,
  type AppliedMaintenanceRule,
} from './maintenance-rules.service.js';

// Une règle au plus par type : elle est désignée par son type, sans id propre
@Controller('garages/:garageId/maintenance-rules')
export class MaintenanceRulesController {
  constructor(private readonly rules: MaintenanceRulesService) {}

  @Get()
  @Can(GaragePolicy, 'access', targetGarage)
  findAll(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
  ): Promise<AppliedMaintenanceRule[]> {
    return this.rules.findAll(garageId);
  }

  @Put(':maintenanceTypeId')
  @Can(GaragePolicy, 'manage', targetGarage)
  save(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('maintenanceTypeId', { schema: maintenanceTypeIdSchema })
    maintenanceTypeId: string,
    @Body({ schema: maintenanceRuleSchema }) body: MaintenanceRuleSettings,
  ): Promise<AppliedMaintenanceRule> {
    return this.rules.save(garageId, maintenanceTypeId, body);
  }

  @Delete(':maintenanceTypeId')
  @HttpCode(204)
  @Can(GaragePolicy, 'manage', targetGarage)
  reset(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('maintenanceTypeId', { schema: maintenanceTypeIdSchema })
    maintenanceTypeId: string,
  ): Promise<void> {
    return this.rules.reset(garageId, maintenanceTypeId);
  }
}
