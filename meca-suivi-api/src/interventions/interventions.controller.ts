import { CurrentUser } from '@nestjs/authentication';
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
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { GaragePolicy, targetGarage } from '../garages/garage.policy.js';
import { garageIdSchema } from '../garages/garages.schemas.js';
import { vehicleIdSchema } from '../vehicles/vehicles.schemas.js';
import {
  createInterventionSchema,
  interventionIdSchema,
  updateInterventionSchema,
  type CreateIntervention,
  type UpdateIntervention,
} from './interventions.schemas.js';
import {
  InterventionsService,
  type InterventionDetails,
} from './interventions.service.js';

@Controller('garages/:garageId/vehicles/:vehicleId/interventions')
@Can(GaragePolicy, 'access', targetGarage)
export class InterventionsController {
  constructor(private readonly interventions: InterventionsService) {}

  // `GaragePolicy` garantit que `:garageId` est le garage de l'utilisateur
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Body({ schema: createInterventionSchema }) body: CreateIntervention,
  ): Promise<InterventionDetails> {
    return this.interventions.create(user, vehicleId, body);
  }

  @Get()
  findAll(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
  ): Promise<InterventionDetails[]> {
    return this.interventions.findAll(garageId, vehicleId);
  }

  @Get(':id')
  findOne(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Param('id', { schema: interventionIdSchema }) id: string,
  ): Promise<InterventionDetails> {
    return this.interventions.findOne(garageId, vehicleId, id);
  }

  @Patch(':id')
  update(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Param('id', { schema: interventionIdSchema }) id: string,
    @Body({ schema: updateInterventionSchema }) body: UpdateIntervention,
  ): Promise<InterventionDetails> {
    return this.interventions.update(garageId, vehicleId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Param('id', { schema: interventionIdSchema }) id: string,
  ): Promise<void> {
    return this.interventions.remove(garageId, vehicleId, id);
  }
}
