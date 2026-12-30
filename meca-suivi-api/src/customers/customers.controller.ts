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
import type { CustomerDetails } from './customers.repository.js';
import {
  createCustomerSchema,
  customerIdSchema,
  updateCustomerSchema,
  type CreateCustomer,
  type UpdateCustomer,
} from './customers.schemas.js';
import { CustomersService } from './customers.service.js';

@Controller('garages/:garageId/customers')
@Can(GaragePolicy, 'access', targetGarage)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Post()
  create(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Body({ schema: createCustomerSchema }) body: CreateCustomer,
  ): Promise<CustomerDetails> {
    return this.customers.create(garageId, body);
  }

  @Get()
  findAll(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
  ): Promise<CustomerDetails[]> {
    return this.customers.findAll(garageId);
  }

  @Get(':id')
  findOne(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: customerIdSchema }) id: string,
  ): Promise<CustomerDetails> {
    return this.customers.findOne(garageId, id);
  }

  @Patch(':id')
  update(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: customerIdSchema }) id: string,
    @Body({ schema: updateCustomerSchema }) body: UpdateCustomer,
  ): Promise<CustomerDetails> {
    return this.customers.update(garageId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: customerIdSchema }) id: string,
  ): Promise<void> {
    return this.customers.remove(garageId, id);
  }
}
