import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateGarage } from './garages.schemas.js';

// Seuls ces champs sortent de l'API
const garageSelect = {
  id: true,
  name: true,
  siret: true,
  address: true,
  postalCode: true,
  city: true,
  phone: true,
  email: true,
} satisfies Prisma.GarageSelect;

export type GarageDetails = Prisma.GarageGetPayload<{
  select: typeof garageSelect;
}>;

@Injectable()
export class GaragesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<GarageDetails | null> {
    return this.prisma.garage.findUnique({
      where: { id },
      select: garageSelect,
    });
  }

  update(id: string, data: UpdateGarage): Promise<GarageDetails> {
    return this.prisma.garage.update({
      where: { id },
      data,
      select: garageSelect,
    });
  }
}
