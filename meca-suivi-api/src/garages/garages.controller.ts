import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { GaragePolicy, targetGarage } from './garage.policy.js';
import type { GarageDetails } from './garages.repository.js';
import {
  garageIdSchema,
  updateGarageSchema,
  type UpdateGarage,
} from './garages.schemas.js';
import { GaragesService } from './garages.service.js';

// Un garage se crée à l'inscription, avec son gérant : voir AuthController
@Controller('garages')
export class GaragesController {
  constructor(private readonly garages: GaragesService) {}

  @Get(':garageId')
  @Can(GaragePolicy, 'access', targetGarage)
  findOne(
    @Param('garageId', { schema: garageIdSchema }) id: string,
  ): Promise<GarageDetails> {
    return this.garages.findOne(id);
  }

  @Patch(':garageId')
  @Can(GaragePolicy, 'manage', targetGarage)
  update(
    @Param('garageId', { schema: garageIdSchema }) id: string,
    @Body({ schema: updateGarageSchema }) body: UpdateGarage,
  ): Promise<GarageDetails> {
    return this.garages.update(id, body);
  }
}
