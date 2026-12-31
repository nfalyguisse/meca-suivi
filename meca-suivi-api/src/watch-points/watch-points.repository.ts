import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const watchPointSelect = {
  id: true,
  description: true,
  resolved: true,
  createdAt: true,
  resolvedAt: true,
  createdByUser: { select: { firstName: true, lastName: true } },
} satisfies Prisma.WatchPointSelect;

export type WatchPointRow = Prisma.WatchPointGetPayload<{
  select: typeof watchPointSelect;
}>;

/** Un point est privé : il se cherche toujours avec son garage. */
export interface WatchPointKey {
  id: string;
  garageId: string;
  vehicleId: string;
}

@Injectable()
export class WatchPointsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Les points à traiter d'abord, puis du plus récent au plus ancien. */
  findAll(garageId: string, vehicleId: string): Promise<WatchPointRow[]> {
    return this.prisma.watchPoint.findMany({
      where: { garageId, vehicleId },
      orderBy: [{ resolved: 'asc' }, { createdAt: 'desc' }],
      select: watchPointSelect,
    });
  }

  findOne(key: WatchPointKey): Promise<WatchPointRow | null> {
    return this.prisma.watchPoint.findUnique({
      where: key,
      select: watchPointSelect,
    });
  }

  create(data: {
    garageId: string;
    vehicleId: string;
    createdByUserId: string;
    description: string;
  }): Promise<WatchPointRow> {
    return this.prisma.watchPoint.create({ data, select: watchPointSelect });
  }

  update(
    key: WatchPointKey,
    data: {
      description?: string;
      resolved?: boolean;
      resolvedAt?: Date | null;
    },
  ): Promise<WatchPointRow> {
    return this.prisma.watchPoint.update({
      where: key,
      data,
      select: watchPointSelect,
    });
  }

  async remove(key: WatchPointKey): Promise<void> {
    await this.prisma.watchPoint.delete({ where: key });
  }
}
