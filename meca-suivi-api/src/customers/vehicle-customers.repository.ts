import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  toVehicleDetails,
  vehicleSelect,
  type VehicleDetails,
} from '../vehicles/vehicles.repository.js';

const linkSelect = {
  startDate: true,
  vehicle: { select: vehicleSelect },
} satisfies Prisma.VehicleCustomerSelect;

type LinkRow = Prisma.VehicleCustomerGetPayload<{ select: typeof linkSelect }>;

export interface CustomerVehicle {
  /** Début du rattachement, au format AAAA-MM-JJ. */
  startDate: string;
  vehicle: VehicleDetails;
}

/** Rattachements client-véhicule. Un rattachement sans date de fin est actif. */
@Injectable()
export class VehicleCustomersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findActive(customerId: string): Promise<CustomerVehicle[]> {
    const links = await this.prisma.vehicleCustomer.findMany({
      where: { customerId, endDate: null },
      orderBy: { vehicle: { licensePlate: 'asc' } },
      select: linkSelect,
    });
    return links.map(toCustomerVehicle);
  }

  async isActive(customerId: string, vehicleId: string): Promise<boolean> {
    const count = await this.prisma.vehicleCustomer.count({
      where: { customerId, vehicleId, endDate: null },
    });
    return count > 0;
  }

  /** Renvoie `null` si le véhicule a déjà un client actif dans ce garage. */
  attach(
    garageId: string,
    customerId: string,
    vehicleId: string,
  ): Promise<CustomerVehicle | null> {
    return this.prisma.$transaction(async (tx) => {
      // Un seul rattachement à la fois par véhicule : sinon, deux demandes
      // simultanées pourraient lui donner chacune un client actif
      await tx.$queryRaw`SELECT id FROM vehicles WHERE id = ${vehicleId}::uuid FOR NO KEY UPDATE`;

      const active = await tx.vehicleCustomer.count({
        where: { vehicleId, endDate: null, customer: { garageId } },
      });
      if (active > 0) {
        return null;
      }
      const link = await tx.vehicleCustomer.create({
        data: { customerId, vehicleId },
        select: linkSelect,
      });
      return toCustomerVehicle(link);
    });
  }

  /** Clôture le rattachement, sans l'effacer. Renvoie `false` s'il n'existe pas. */
  async detach(customerId: string, vehicleId: string): Promise<boolean> {
    const { count } = await this.prisma.vehicleCustomer.updateMany({
      where: { customerId, vehicleId, endDate: null },
      data: { endDate: new Date() },
    });
    return count > 0;
  }
}

function toCustomerVehicle({ startDate, vehicle }: LinkRow): CustomerVehicle {
  return {
    startDate: startDate.toISOString().slice(0, 10),
    vehicle: toVehicleDetails(vehicle),
  };
}
