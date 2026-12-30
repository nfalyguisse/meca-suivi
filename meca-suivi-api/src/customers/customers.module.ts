import { Module } from '@nestjs/common';
import { OwnersModule } from '../owners/owners.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { CustomersController } from './customers.controller.js';
import { CustomersRepository } from './customers.repository.js';
import { CustomersService } from './customers.service.js';
import { OwnerInvitationsController } from './owner-invitations.controller.js';
import { OwnerInvitationsService } from './owner-invitations.service.js';
import { VehicleCustomersController } from './vehicle-customers.controller.js';
import { VehicleCustomersRepository } from './vehicle-customers.repository.js';
import { VehicleCustomersService } from './vehicle-customers.service.js';

@Module({
  imports: [PrismaModule, VehiclesModule, OwnersModule],
  controllers: [
    CustomersController,
    VehicleCustomersController,
    OwnerInvitationsController,
  ],
  providers: [
    CustomersService,
    CustomersRepository,
    VehicleCustomersService,
    VehicleCustomersRepository,
    OwnerInvitationsService,
  ],
})
export class CustomersModule {}
