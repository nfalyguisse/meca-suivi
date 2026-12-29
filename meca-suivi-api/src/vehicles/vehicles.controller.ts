import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { VehicleDetails } from './vehicles.repository.js';
import {
  createVehicleSchema,
  findVehicleSchema,
  updateVehicleSchema,
  vehicleIdSchema,
  type CreateVehicle,
  type FindVehicle,
  type UpdateVehicle,
} from './vehicles.schemas.js';
import { VehiclesService } from './vehicles.service.js';

// TODO : routes ouvertes à tous tant que la connexion (Epic 1) n'existe pas.
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @Post()
  create(
    @Body({ schema: createVehicleSchema }) body: CreateVehicle,
  ): Promise<VehicleDetails> {
    return this.vehicles.create(body);
  }

  // Plaque obligatoire : on ne liste pas les véhicules de tous les garages
  @Get()
  findByLicensePlate(
    @Query({ schema: findVehicleSchema }) { licensePlate }: FindVehicle,
  ): Promise<VehicleDetails> {
    return this.vehicles.findOne({ licensePlate });
  }

  @Get(':id')
  findOne(
    @Param('id', { schema: vehicleIdSchema }) id: string,
  ): Promise<VehicleDetails> {
    return this.vehicles.findOne({ id });
  }

  @Patch(':id')
  update(
    @Param('id', { schema: vehicleIdSchema }) id: string,
    @Body({ schema: updateVehicleSchema }) body: UpdateVehicle,
  ): Promise<VehicleDetails> {
    return this.vehicles.update(id, body);
  }
}
