import { Can } from '@nestjs/authorization';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { GaragePolicy, targetGarage } from '../garages/garage.policy.js';
import { garageIdSchema } from '../garages/garages.schemas.js';
import { vehicleIdSchema } from '../vehicles/vehicles.schemas.js';
import {
  attachVehicleSchema,
  customerIdSchema,
  type AttachVehicle,
} from './customers.schemas.js';
import type { CustomerVehicle } from './vehicle-customers.repository.js';
import { VehicleCustomersService } from './vehicle-customers.service.js';

@Controller('garages/:garageId/customers/:customerId/vehicles')
@Can(GaragePolicy, 'access', targetGarage)
export class VehicleCustomersController {
  constructor(private readonly links: VehicleCustomersService) {}

  @Get()
  findAll(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('customerId', { schema: customerIdSchema }) customerId: string,
  ): Promise<CustomerVehicle[]> {
    return this.links.findAll(garageId, customerId);
  }

  @Post()
  attach(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('customerId', { schema: customerIdSchema }) customerId: string,
    @Body({ schema: attachVehicleSchema }) { vehicleId }: AttachVehicle,
  ): Promise<CustomerVehicle> {
    return this.links.attach(garageId, customerId, vehicleId);
  }

  @Delete(':vehicleId')
  @HttpCode(204)
  detach(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('customerId', { schema: customerIdSchema }) customerId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
  ): Promise<void> {
    return this.links.detach(garageId, customerId, vehicleId);
  }
}
