import { Can } from '@nestjs/authorization';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { GaragePolicy, targetGarage } from '../garages/garage.policy.js';
import { garageIdSchema } from '../garages/garages.schemas.js';
import type { MaintenanceTypeDetails } from './maintenance-types.repository.js';
import {
  createMaintenanceTypeSchema,
  maintenanceTypeIdSchema,
  updateMaintenanceTypeSchema,
  type CreateMaintenanceType,
  type UpdateMaintenanceType,
} from './maintenance-types.schemas.js';
import { MaintenanceTypesService } from './maintenance-types.service.js';

// Toute l'équipe consulte la liste, seul le gérant la modifie
@Controller('garages/:garageId/maintenance-types')
export class MaintenanceTypesController {
  constructor(private readonly types: MaintenanceTypesService) {}

  @Get()
  @Can(GaragePolicy, 'access', targetGarage)
  findAll(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
  ): Promise<MaintenanceTypeDetails[]> {
    return this.types.findAll(garageId);
  }

  @Post()
  @Can(GaragePolicy, 'manage', targetGarage)
  create(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Body({ schema: createMaintenanceTypeSchema }) body: CreateMaintenanceType,
  ): Promise<MaintenanceTypeDetails> {
    return this.types.create(garageId, body);
  }

  @Patch(':id')
  @Can(GaragePolicy, 'manage', targetGarage)
  update(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: maintenanceTypeIdSchema }) id: string,
    @Body({ schema: updateMaintenanceTypeSchema }) body: UpdateMaintenanceType,
  ): Promise<MaintenanceTypeDetails> {
    return this.types.update(garageId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(GaragePolicy, 'manage', targetGarage)
  remove(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: maintenanceTypeIdSchema }) id: string,
  ): Promise<void> {
    return this.types.remove(garageId, id);
  }
}
