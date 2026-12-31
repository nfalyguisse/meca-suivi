import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Le carnet est partagé entre garages : ne jamais y ajouter de donnée privée
// (client, note, point de vigilance)
const interventionSelect = {
  id: true,
  interventionDate: true,
  mileage: true,
  certificationLevel: true,
  externalGarageName: true,
  description: true,
  createdAt: true,
  garage: { select: { id: true, name: true } },
  enteredByUser: { select: { firstName: true, lastName: true } },
  operations: {
    orderBy: { maintenanceType: { label: 'asc' } },
    select: {
      comment: true,
      maintenanceType: { select: { id: true, label: true } },
    },
  },
} satisfies Prisma.InterventionSelect;

export type InterventionRow = Prisma.InterventionGetPayload<{
  select: typeof interventionSelect;
}>;

export interface InterventionData {
  interventionDate: string;
  mileage: number;
  description?: string | null;
  operations: { maintenanceTypeId: string; comment?: string | null }[];
}

/** Place d'une intervention dans le carnet : sa date, puis son ordre de saisie. */
export interface LogPosition {
  interventionDate: string;
  createdAt: Date;
}

@Injectable()
export class InterventionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** De la plus récente à la plus ancienne. */
  findAll(vehicleId: string): Promise<InterventionRow[]> {
    return this.prisma.intervention.findMany({
      where: { vehicleId },
      orderBy: [{ interventionDate: 'desc' }, { createdAt: 'desc' }],
      select: interventionSelect,
    });
  }

  findOne(vehicleId: string, id: string): Promise<InterventionRow | null> {
    return this.prisma.intervention.findUnique({
      where: { id, vehicleId },
      select: interventionSelect,
    });
  }

  /** Kilométrages des interventions qui précèdent et suivent cette place. */
  async findNeighbourMileages(
    vehicleId: string,
    { interventionDate, createdAt }: LogPosition,
    ignoredId?: string,
  ): Promise<{ previous?: number; next?: number }> {
    const date = new Date(interventionDate);
    const where = { vehicleId, id: { not: ignoredId } };
    const [previous, next] = await Promise.all([
      this.prisma.intervention.findFirst({
        where: {
          ...where,
          OR: [
            { interventionDate: { lt: date } },
            { interventionDate: date, createdAt: { lt: createdAt } },
          ],
        },
        orderBy: [{ interventionDate: 'desc' }, { createdAt: 'desc' }],
        select: { mileage: true },
      }),
      this.prisma.intervention.findFirst({
        where: {
          ...where,
          OR: [
            { interventionDate: { gt: date } },
            { interventionDate: date, createdAt: { gt: createdAt } },
          ],
        },
        orderBy: [{ interventionDate: 'asc' }, { createdAt: 'asc' }],
        select: { mileage: true },
      }),
    ]);
    return { previous: previous?.mileage, next: next?.mileage };
  }

  /** Intervention faite par un garage inscrit : elle est certifiée. */
  createCertified(
    author: { garageId: string; userId: string },
    vehicleId: string,
    { interventionDate, operations, ...data }: InterventionData,
  ): Promise<InterventionRow> {
    return this.prisma.intervention.create({
      data: {
        ...data,
        vehicleId,
        garageId: author.garageId,
        enteredByUserId: author.userId,
        certificationLevel: 'CERTIFIED_PRO',
        interventionDate: new Date(interventionDate),
        operations: { create: operations },
      },
      select: interventionSelect,
    });
  }

  update(
    garageId: string,
    id: string,
    { interventionDate, operations, ...data }: Partial<InterventionData>,
  ): Promise<InterventionRow> {
    return this.prisma.intervention.update({
      where: { id, garageId },
      data: {
        ...data,
        interventionDate: interventionDate && new Date(interventionDate),
        operations: operations && { deleteMany: {}, create: operations },
      },
      select: interventionSelect,
    });
  }

  async remove(garageId: string, id: string): Promise<void> {
    await this.prisma.intervention.delete({ where: { id, garageId } });
  }
}
