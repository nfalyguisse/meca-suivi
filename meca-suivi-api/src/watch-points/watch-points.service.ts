import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { VehiclesService } from '../vehicles/vehicles.service.js';
import {
  WatchPointsRepository,
  type WatchPointKey,
  type WatchPointRow,
} from './watch-points.repository.js';
import type {
  CreateWatchPoint,
  UpdateWatchPoint,
} from './watch-points.schemas.js';

export interface WatchPointDetails {
  id: string;
  description: string;
  resolved: boolean;
  createdAt: Date;
  resolvedAt: Date | null;
  createdBy: { firstName: string; lastName: string };
}

/** Points de vigilance d'un véhicule, privés au garage qui les a notés. */
@Injectable()
export class WatchPointsService {
  constructor(
    private readonly watchPoints: WatchPointsRepository,
    private readonly vehicles: VehiclesService,
  ) {}

  async findAll(
    garageId: string,
    vehicleId: string,
  ): Promise<WatchPointDetails[]> {
    await this.vehicles.ensureFollowed(garageId, vehicleId);
    const rows = await this.watchPoints.findAll(garageId, vehicleId);
    return rows.map(toDetails);
  }

  async create(
    {
      id: createdByUserId,
      garageId,
    }: Pick<AuthenticatedUser, 'id' | 'garageId'>,
    vehicleId: string,
    { description }: CreateWatchPoint,
  ): Promise<WatchPointDetails> {
    await this.vehicles.ensureFollowed(garageId, vehicleId);
    const row = await this.watchPoints.create({
      garageId,
      vehicleId,
      createdByUserId,
      description,
    });
    return toDetails(row);
  }

  async update(
    key: WatchPointKey,
    data: UpdateWatchPoint,
  ): Promise<WatchPointDetails> {
    const current = await this.getRow(key);
    // La date ne bouge que si l'état change : renvoyer `resolved: true` la garde
    const resolution =
      data.resolved === undefined || data.resolved === current.resolved
        ? {}
        : { resolvedAt: data.resolved ? new Date() : null };
    return toDetails(
      await this.watchPoints.update(key, { ...data, ...resolution }),
    );
  }

  async remove(key: WatchPointKey): Promise<void> {
    await this.getRow(key);
    await this.watchPoints.remove(key);
  }

  private async getRow(key: WatchPointKey): Promise<WatchPointRow> {
    await this.vehicles.ensureFollowed(key.garageId, key.vehicleId);
    const row = await this.watchPoints.findOne(key);
    if (!row) {
      throw new NotFoundException('Ce point de vigilance est introuvable.', {
        errorCode: 'WATCH_POINT_NOT_FOUND',
      });
    }
    return row;
  }
}

function toDetails({
  createdByUser,
  ...row
}: WatchPointRow): WatchPointDetails {
  return { ...row, createdBy: createdByUser };
}
