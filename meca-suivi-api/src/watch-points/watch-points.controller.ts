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
  createWatchPointSchema,
  updateWatchPointSchema,
  watchPointIdSchema,
  type CreateWatchPoint,
  type UpdateWatchPoint,
} from './watch-points.schemas.js';
import {
  WatchPointsService,
  type WatchPointDetails,
} from './watch-points.service.js';

@Controller('garages/:garageId/vehicles/:vehicleId/watch-points')
@Can(GaragePolicy, 'access', targetGarage)
export class WatchPointsController {
  constructor(private readonly watchPoints: WatchPointsService) {}

  // `GaragePolicy` garantit que `:garageId` est le garage de l'utilisateur
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Body({ schema: createWatchPointSchema }) body: CreateWatchPoint,
  ): Promise<WatchPointDetails> {
    return this.watchPoints.create(user, vehicleId, body);
  }

  @Get()
  findAll(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
  ): Promise<WatchPointDetails[]> {
    return this.watchPoints.findAll(garageId, vehicleId);
  }

  @Patch(':id')
  update(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Param('id', { schema: watchPointIdSchema }) id: string,
    @Body({ schema: updateWatchPointSchema }) body: UpdateWatchPoint,
  ): Promise<WatchPointDetails> {
    return this.watchPoints.update({ id, garageId, vehicleId }, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Param('id', { schema: watchPointIdSchema }) id: string,
  ): Promise<void> {
    return this.watchPoints.remove({ id, garageId, vehicleId });
  }
}
