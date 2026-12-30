import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateMaintenanceType,
  UpdateMaintenanceType,
} from './maintenance-types.schemas.js';

const typeSelect = {
  id: true,
  garageId: true,
  label: true,
  defaultIntervalMonths: true,
  defaultIntervalKm: true,
} satisfies Prisma.MaintenanceTypeSelect;

type TypeRow = Prisma.MaintenanceTypeGetPayload<{ select: typeof typeSelect }>;

export interface MaintenanceTypeDetails extends Omit<TypeRow, 'garageId'> {
  /** Commun à tous les garages, donc non modifiable. */
  shared: boolean;
}

/** Un garage voit les types communs et les siens, jamais ceux d'un autre garage. */
@Injectable()
export class MaintenanceTypesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Les types communs d'abord, puis ceux du garage. */
  async findAll(garageId: string): Promise<MaintenanceTypeDetails[]> {
    const types = await this.prisma.maintenanceType.findMany({
      where: visibleTo(garageId),
      orderBy: [
        { garageId: { sort: 'asc', nulls: 'first' } },
        { label: 'asc' },
      ],
      select: typeSelect,
    });
    return types.map(toDetails);
  }

  async findOne(
    garageId: string,
    id: string,
  ): Promise<MaintenanceTypeDetails | null> {
    const type = await this.prisma.maintenanceType.findUnique({
      where: { id, ...visibleTo(garageId) },
      select: typeSelect,
    });
    return type && toDetails(type);
  }

  async create(
    garageId: string,
    data: CreateMaintenanceType,
  ): Promise<MaintenanceTypeDetails> {
    const type = await this.prisma.maintenanceType.create({
      data: { ...data, garageId },
      select: typeSelect,
    });
    return toDetails(type);
  }

  async update(
    garageId: string,
    id: string,
    data: UpdateMaintenanceType,
  ): Promise<MaintenanceTypeDetails> {
    const type = await this.prisma.maintenanceType.update({
      where: { id, garageId },
      data,
      select: typeSelect,
    });
    return toDetails(type);
  }

  /** La base refuse la suppression d'un type déjà utilisé. */
  async remove(garageId: string, id: string): Promise<void> {
    await this.prisma.maintenanceType.delete({ where: { id, garageId } });
  }
}

function visibleTo(garageId: string) {
  return {
    OR: [{ garageId: null }, { garageId }],
  } satisfies Prisma.MaintenanceTypeWhereInput;
}

function toDetails({ garageId, ...type }: TypeRow): MaintenanceTypeDetails {
  return { ...type, shared: garageId === null };
}
