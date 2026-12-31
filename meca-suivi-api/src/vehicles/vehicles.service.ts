import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { rejectDuplicate } from '../prisma/prisma-error.js';
import {
  VehiclesRepository,
  type VehicleDetails,
} from './vehicles.repository.js';
import type { CreateVehicle, UpdateVehicle } from './vehicles.schemas.js';

const DUPLICATES = {
  vehicles_license_plate_key: {
    errorCode: 'LICENSE_PLATE_ALREADY_EXISTS',
    message: 'Un véhicule existe déjà avec cette plaque.',
  },
  vehicles_vin_key: {
    errorCode: 'VIN_ALREADY_EXISTS',
    message: 'Un véhicule existe déjà avec ce numéro VIN.',
  },
};

@Injectable()
export class VehiclesService {
  constructor(private readonly vehicles: VehiclesRepository) {}

  create(data: CreateVehicle): Promise<VehicleDetails> {
    return rejectDuplicate(this.vehicles.create(data), DUPLICATES);
  }

  async findOne(
    criteria: { id: string } | { licensePlate: string },
  ): Promise<VehicleDetails> {
    const vehicle = await this.vehicles.findOne(criteria);
    if (!vehicle) {
      throw new NotFoundException('Ce véhicule est introuvable.', {
        errorCode: 'VEHICLE_NOT_FOUND',
      });
    }
    return vehicle;
  }

  /** Le carnet d'un véhicule est réservé aux garages qui le suivent. */
  async ensureFollowed(garageId: string, id: string): Promise<void> {
    await this.findOne({ id });
    if (!(await this.vehicles.isFollowedBy(garageId, id))) {
      throw new ForbiddenException(
        'Rattachez ce véhicule à un de vos clients pour accéder à son carnet.',
        { errorCode: 'VEHICLE_NOT_FOLLOWED' },
      );
    }
  }

  async update(
    garageId: string,
    id: string,
    data: UpdateVehicle,
  ): Promise<VehicleDetails> {
    await this.findOne({ id });
    if (!(await this.vehicles.isEditableBy(garageId, id))) {
      throw new ForbiddenException(
        'Rattachez ce véhicule à un de vos clients pour pouvoir le modifier.',
        { errorCode: 'VEHICLE_NOT_FOLLOWED' },
      );
    }
    return rejectDuplicate(this.vehicles.update(id, data), DUPLICATES);
  }
}
