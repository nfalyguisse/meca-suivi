import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { CustomersController } from './customers.controller.js';
import { CustomersRepository } from './customers.repository.js';
import { CustomersService } from './customers.service.js';
import { VehicleCustomersController } from './vehicle-customers.controller.js';
import { VehicleCustomersRepository } from './vehicle-customers.repository.js';
import { VehicleCustomersService } from './vehicle-customers.service.js';

@Module({
  imports: [PrismaModule, VehiclesModule],
  controllers: [CustomersController, VehicleCustomersController],
  providers: [
    CustomersService,
    CustomersRepository,
    VehicleCustomersService,
    VehicleCustomersRepository,
  ],
})
export class CustomersModule {}
