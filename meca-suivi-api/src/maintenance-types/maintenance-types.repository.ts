import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { MaintenanceTypeData } from './maintenance-types.schemas.js';

export const typeSelect = {
  id: true,
  garageId: true,
  label: true,
  defaultIntervalMonths: true,
  defaultIntervalKm: true,
} satisfies Prisma.MaintenanceTypeSelect;

/** Les types communs d'abord, puis ceux du garage. */
export const typeOrder = [
  { garageId: { sort: 'asc', nulls: 'first' } },
  { label: 'asc' },
] satisfies Prisma.MaintenanceTypeOrderByWithRelationInput[];

type TypeRow = Prisma.MaintenanceTypeGetPayload<{ select: typeof typeSelect }>;

export interface MaintenanceTypeDetails extends Omit<TypeRow, 'garageId'> {
  /** Commun à tous les garages, donc non modifiable. */
  shared: boolean;
}

/** Un garage voit les types communs et les siens, jamais ceux d'un autre garage. */
@Injectable()
export class MaintenanceTypesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(garageId: string): Promise<MaintenanceTypeDetails[]> {
    const types = await this.prisma.maintenanceType.findMany({
      where: visibleTo(garageId),
      orderBy: typeOrder,
      select: typeSelect,
    });
    return types.map(toMaintenanceTypeDetails);
  }

  async findOne(
    garageId: string,
    id: string,
  ): Promise<MaintenanceTypeDetails | null> {
    const type = await this.prisma.maintenanceType.findUnique({
      where: { id, ...visibleTo(garageId) },
      select: typeSelect,
    });
    return type && toMaintenanceTypeDetails(type);
  }

  /** Compte, parmi ces types, ceux que le garage peut utiliser. */
  countVisible(garageId: string, ids: string[]): Promise<number> {
    return this.prisma.maintenanceType.count({
      where: { id: { in: ids }, ...visibleTo(garageId) },
    });
  }

  /** Vrai si le type figure dans au moins une intervention. */
  async isUsed(id: string): Promise<boolean> {
    const count = await this.prisma.interventionOperation.count({
      where: { maintenanceTypeId: id },
    });
    return count > 0;
  }

  async create(
    garageId: string,
    data: MaintenanceTypeData,
  ): Promise<MaintenanceTypeDetails> {
    const type = await this.prisma.maintenanceType.create({
      data: { ...data, garageId },
      select: typeSelect,
    });
    return toMaintenanceTypeDetails(type);
  }

  async update(
    garageId: string,
    id: string,
    data: MaintenanceTypeData,
  ): Promise<MaintenanceTypeDetails> {
    const type = await this.prisma.maintenanceType.update({
      where: { id, garageId },
      data,
      select: typeSelect,
    });
    return toMaintenanceTypeDetails(type);
  }

  /**
   * Supprime aussi la règle du garage, qui n'est qu'un réglage du type. La base
   * refuse la suppression d'un type utilisé : la règle est alors gardée.
   */
  async remove(garageId: string, id: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.maintenanceRule.deleteMany({
        where: { garageId, maintenanceTypeId: id },
      }),
      this.prisma.maintenanceType.delete({ where: { id, garageId } }),
    ]);
  }
}

export function visibleTo(garageId: string) {
  return {
    OR: [{ garageId: null }, { garageId }],
  } satisfies Prisma.MaintenanceTypeWhereInput;
}

export function toMaintenanceTypeDetails({
  garageId,
  ...type
}: TypeRow): MaintenanceTypeDetails {
  return { ...type, shared: garageId === null };
}
