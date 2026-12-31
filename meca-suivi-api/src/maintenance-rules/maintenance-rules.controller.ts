import { Can } from '@nestjs/authorization';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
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
  async save(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('maintenanceTypeId', { schema: maintenanceTypeIdSchema })
    maintenanceTypeId: string,
    @Body({ schema: maintenanceRuleSchema }) body: MaintenanceRuleSettings,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AppliedMaintenanceRule> {
    const { rule, created } = await this.rules.save(
      garageId,
      maintenanceTypeId,
      body,
    );
    response.status(created ? 201 : 200);
    return rule;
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
