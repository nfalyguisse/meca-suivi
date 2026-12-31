import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import type { CertificationLevel } from '../generated/prisma/enums.js';
import { MaintenanceTypesService } from '../maintenance-types/maintenance-types.service.js';
import { VehiclesService } from '../vehicles/vehicles.service.js';
import {
  InterventionsRepository,
  type InterventionRow,
  type LogPosition,
} from './interventions.repository.js';
import type {
  CreateIntervention,
  UpdateIntervention,
} from './interventions.schemas.js';

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface InterventionDetails {
  id: string;
  /** Date sans heure, au format AAAA-MM-JJ. */
  interventionDate: string;
  mileage: number;
  certificationLevel: CertificationLevel;
  garageName: string | null;
  /** Auteur, visible seulement par son garage. */
  enteredBy: { firstName: string; lastName: string } | null;
  description: string | null;
  operations: InterventionRow['operations'];
  /** Vrai si le garage qui consulte peut encore la corriger ou la supprimer. */
  editable: boolean;
}

/** Carnet d'un véhicule, ouvert aux garages qui le suivent. */
@Injectable()
export class InterventionsService {
  constructor(
    private readonly interventions: InterventionsRepository,
    private readonly vehicles: VehiclesService,
    private readonly types: MaintenanceTypesService,
  ) {}

  async findAll(
    garageId: string,
    vehicleId: string,
  ): Promise<InterventionDetails[]> {
    await this.vehicles.ensureFollowed(garageId, vehicleId);
    const interventions = await this.interventions.findAll(vehicleId);
    return interventions.map((row) => toDetails(row, garageId));
  }

  async findOne(
    garageId: string,
    vehicleId: string,
    id: string,
  ): Promise<InterventionDetails> {
    return toDetails(await this.getRow(garageId, vehicleId, id), garageId);
  }

  async create(
    { id: userId, garageId }: Pick<AuthenticatedUser, 'id' | 'garageId'>,
    vehicleId: string,
    { confirmMileage, ...data }: CreateIntervention,
  ): Promise<InterventionDetails> {
    await this.vehicles.ensureFollowed(garageId, vehicleId);
    await this.ensureTypesAreVisible(garageId, data);
    if (!confirmMileage) {
      await this.ensureMileageIsConsistent(vehicleId, data.mileage, {
        interventionDate: data.interventionDate,
        createdAt: new Date(),
      });
    }
    const row = await this.interventions.createCertified(
      { garageId, userId },
      vehicleId,
      data,
    );
    return toDetails(row, garageId);
  }

  async update(
    garageId: string,
    vehicleId: string,
    id: string,
    { confirmMileage, ...data }: UpdateIntervention,
  ): Promise<InterventionDetails> {
    const current = await this.getEditableRow(garageId, vehicleId, id);
    await this.ensureTypesAreVisible(garageId, data);
    const currentDate = toDateString(current.interventionDate);
    const { mileage = current.mileage, interventionDate = currentDate } = data;
    // Un kilométrage déjà confirmé n'est pas à reconfirmer s'il ne change pas
    const hasMoved =
      mileage !== current.mileage || interventionDate !== currentDate;
    if (hasMoved && !confirmMileage) {
      await this.ensureMileageIsConsistent(
        vehicleId,
        mileage,
        { interventionDate, createdAt: current.createdAt },
        id,
      );
    }
    const row = await this.interventions.update(garageId, id, data);
    return toDetails(row, garageId);
  }

  async remove(garageId: string, vehicleId: string, id: string): Promise<void> {
    await this.getEditableRow(garageId, vehicleId, id);
    await this.interventions.remove(garageId, id);
  }

  private async getRow(
    garageId: string,
    vehicleId: string,
    id: string,
  ): Promise<InterventionRow> {
    await this.vehicles.ensureFollowed(garageId, vehicleId);
    const row = await this.interventions.findOne(vehicleId, id);
    if (!row) {
      throw new NotFoundException('Cette intervention est introuvable.', {
        errorCode: 'INTERVENTION_NOT_FOUND',
      });
    }
    return row;
  }

  private async getEditableRow(
    garageId: string,
    vehicleId: string,
    id: string,
  ): Promise<InterventionRow> {
    const row = await this.getRow(garageId, vehicleId, id);
    if (row.garage?.id !== garageId) {
      throw new ForbiddenException(
        "Cette intervention n'a pas été saisie par votre garage : vous ne pouvez pas la modifier.",
        { errorCode: 'INTERVENTION_NOT_OWNED' },
      );
    }
    if (!isInEditWindow(row)) {
      throw new ForbiddenException(
        "Cette intervention a été saisie il y a plus de 24 heures : elle n'est plus modifiable.",
        { errorCode: 'INTERVENTION_LOCKED' },
      );
    }
    return row;
  }

  private async ensureTypesAreVisible(
    garageId: string,
    { operations = [] }: Pick<UpdateIntervention, 'operations'>,
  ): Promise<void> {
    await this.types.ensureVisible(
      garageId,
      operations.map(({ maintenanceTypeId }) => maintenanceTypeId),
    );
  }

  /** Le kilométrage doit suivre l'ordre du carnet, sauf confirmation. */
  private async ensureMileageIsConsistent(
    vehicleId: string,
    mileage: number,
    position: LogPosition,
    ignoredId?: string,
  ): Promise<void> {
    const { previous, next } = await this.interventions.findNeighbourMileages(
      vehicleId,
      position,
      ignoredId,
    );
    let problem: string | undefined;
    if (previous !== undefined && mileage < previous) {
      problem = `inférieur à celui de l'intervention précédente (${previous} km)`;
    } else if (next !== undefined && mileage > next) {
      problem = `supérieur à celui de l'intervention suivante (${next} km)`;
    }
    if (problem) {
      throw new ConflictException(
        `Le kilométrage est ${problem}. Corrigez-le, ou confirmez-le s'il est exact.`,
        { errorCode: 'MILEAGE_INCONSISTENT' },
      );
    }
  }
}

function toDetails(
  row: InterventionRow,
  viewerGarageId: string,
): InterventionDetails {
  const isOwn = row.garage?.id === viewerGarageId;
  return {
    id: row.id,
    interventionDate: toDateString(row.interventionDate),
    mileage: row.mileage,
    certificationLevel: row.certificationLevel,
    garageName: row.garage?.name ?? row.externalGarageName,
    enteredBy: isOwn ? row.enteredByUser : null,
    description: row.description,
    operations: row.operations,
    editable: isOwn && isInEditWindow(row),
  };
}

function isInEditWindow({ createdAt }: InterventionRow): boolean {
  return Date.now() - createdAt.getTime() < EDIT_WINDOW_MS;
}

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}
