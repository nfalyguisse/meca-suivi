import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { VehiclesService } from '../vehicles/vehicles.service.js';
import { CustomersService } from './customers.service.js';
import {
  VehicleCustomersRepository,
  type CustomerVehicle,
} from './vehicle-customers.repository.js';

@Injectable()
export class VehicleCustomersService {
  constructor(
    private readonly links: VehicleCustomersRepository,
    private readonly customers: CustomersService,
    private readonly vehicles: VehiclesService,
  ) {}

  async findAll(
    garageId: string,
    customerId: string,
  ): Promise<CustomerVehicle[]> {
    await this.customers.findOne(garageId, customerId);
    return this.links.findActive(customerId);
  }

  async attach(
    garageId: string,
    customerId: string,
    vehicleId: string,
  ): Promise<CustomerVehicle> {
    await this.customers.findOne(garageId, customerId);
    await this.vehicles.findOne({ id: vehicleId });
    const link = await this.links.attach(garageId, customerId, vehicleId);
    if (!link) {
      throw new ConflictException(
        'Ce véhicule est déjà rattaché à un client de votre garage.',
        { errorCode: 'VEHICLE_ALREADY_ATTACHED' },
      );
    }
    return link;
  }

  async detach(
    garageId: string,
    customerId: string,
    vehicleId: string,
  ): Promise<void> {
    await this.customers.findOne(garageId, customerId);
    ensureAttached(await this.links.detach(customerId, vehicleId));
  }

  /** Refuse un véhicule qui n'est pas rattaché à ce client du garage. */
  async checkAttached(
    garageId: string,
    customerId: string,
    vehicleId: string,
  ): Promise<void> {
    await this.customers.findOne(garageId, customerId);
    ensureAttached(await this.links.isActive(customerId, vehicleId));
  }
}

function ensureAttached(attached: boolean): void {
  if (!attached) {
    throw new NotFoundException("Ce véhicule n'est pas rattaché à ce client.", {
      errorCode: 'VEHICLE_NOT_ATTACHED',
    });
  }
}
