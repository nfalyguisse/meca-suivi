import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import type { GarageDetails } from './garages.repository.js';
import {
  createGarageSchema,
  garageIdSchema,
  updateGarageSchema,
  type CreateGarage,
  type UpdateGarage,
} from './garages.schemas.js';
import { GaragesService } from './garages.service.js';

// TODO : routes ouvertes à tous tant que la connexion (Epic 1) n'existe pas.
// Il faudra ensuite limiter la lecture et la modification au garage connecté.
@Controller('garages')
export class GaragesController {
  constructor(private readonly garages: GaragesService) {}

  @Post()
  create(
    @Body({ schema: createGarageSchema }) body: CreateGarage,
  ): Promise<GarageDetails> {
    return this.garages.create(body);
  }

  @Get(':id')
  findOne(
    @Param('id', { schema: garageIdSchema }) id: string,
  ): Promise<GarageDetails> {
    return this.garages.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: garageIdSchema }) id: string,
    @Body({ schema: updateGarageSchema }) body: UpdateGarage,
  ): Promise<GarageDetails> {
    return this.garages.update(id, body);
  }
}
