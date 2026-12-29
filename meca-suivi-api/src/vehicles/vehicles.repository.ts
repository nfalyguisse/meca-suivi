import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateVehicle, UpdateVehicle } from './vehicles.schemas.js';

// Seuls ces champs sortent de l'API. Le véhicule est partagé entre garages :
// ne jamais y ajouter de donnée privée (client, note, point de vigilance)
const vehicleSelect = {
  id: true,
  licensePlate: true,
  vin: true,
  make: true,
  model: true,
  engine: true,
  firstRegistrationDate: true,
} satisfies Prisma.VehicleSelect;

type VehicleRow = Prisma.VehicleGetPayload<{ select: typeof vehicleSelect }>;

export type VehicleDetails = Omit<VehicleRow, 'firstRegistrationDate'> & {
  /** Date sans heure, au format AAAA-MM-JJ. */
  firstRegistrationDate: string | null;
};

@Injectable()
export class VehiclesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateVehicle): Promise<VehicleDetails> {
    return toDetails(
      await this.prisma.vehicle.create({
        data: { ...data, ...toDateColumn(data) },
        select: vehicleSelect,
      }),
    );
  }

  async findOne(
    where: { id: string } | { licensePlate: string },
  ): Promise<VehicleDetails | null> {
    const vehicle = await this.prisma.vehicle.findUnique({
      where,
      select: vehicleSelect,
    });
    return vehicle && toDetails(vehicle);
  }

  async update(id: string, data: UpdateVehicle): Promise<VehicleDetails> {
    return toDetails(
      await this.prisma.vehicle.update({
        where: { id },
        data: { ...data, ...toDateColumn(data) },
        select: vehicleSelect,
      }),
    );
  }
}

// Prisma attend un objet Date, même pour une colonne sans heure
function toDateColumn({ firstRegistrationDate }: UpdateVehicle) {
  return {
    firstRegistrationDate:
      firstRegistrationDate && new Date(firstRegistrationDate),
  };
}

function toDetails(vehicle: VehicleRow): VehicleDetails {
  return {
    ...vehicle,
    firstRegistrationDate:
      vehicle.firstRegistrationDate?.toISOString().slice(0, 10) ?? null,
  };
}
