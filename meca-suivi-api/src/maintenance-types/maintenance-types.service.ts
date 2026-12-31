import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { rejectDuplicate } from '../prisma/prisma-error.js';
import {
  MaintenanceTypesRepository,
  type MaintenanceTypeDetails,
} from './maintenance-types.repository.js';
import type { MaintenanceTypeData } from './maintenance-types.schemas.js';

const LABEL_TAKEN = {
  errorCode: 'MAINTENANCE_TYPE_ALREADY_EXISTS',
  message: "Ce type d'entretien existe déjà dans votre liste.",
};
const DUPLICATES = { maintenance_types_garage_id_label_key: LABEL_TAKEN };

function typeNotFound(): NotFoundException {
  return new NotFoundException("Ce type d'entretien est introuvable.", {
    errorCode: 'MAINTENANCE_TYPE_NOT_FOUND',
  });
}

@Injectable()
export class MaintenanceTypesService {
  constructor(private readonly types: MaintenanceTypesRepository) {}

  findAll(garageId: string): Promise<MaintenanceTypeDetails[]> {
    return this.types.findAll(garageId);
  }

  /** Type commun ou propre au garage. */
  async findOne(garageId: string, id: string): Promise<MaintenanceTypeDetails> {
    const type = await this.types.findOne(garageId, id);
    if (!type) {
      throw typeNotFound();
    }
    return type;
  }

  /** Refuse un type inconnu ou propre à un autre garage. `ids` est sans doublon. */
  async ensureVisible(garageId: string, ids: string[]): Promise<void> {
    if ((await this.types.countVisible(garageId, ids)) !== ids.length) {
      throw typeNotFound();
    }
  }

  async create(
    garageId: string,
    data: MaintenanceTypeData,
  ): Promise<MaintenanceTypeDetails> {
    await this.ensureLabelIsFree(garageId, data.label);
    return rejectDuplicate(this.types.create(garageId, data), DUPLICATES);
  }

  async update(
    garageId: string,
    id: string,
    data: MaintenanceTypeData,
  ): Promise<MaintenanceTypeDetails> {
    const current = await this.ensureOwn(garageId, id);
    if (data.label !== current.label && (await this.types.isUsed(id))) {
      // Le nom apparaît dans des carnets déjà remplis
      throw new ConflictException(
        "Ce type d'entretien figure déjà dans une intervention : il ne peut plus être renommé.",
        { errorCode: 'MAINTENANCE_TYPE_IN_USE' },
      );
    }
    await this.ensureLabelIsFree(garageId, data.label, id);
    return rejectDuplicate(this.types.update(garageId, id, data), DUPLICATES);
  }

  async remove(garageId: string, id: string): Promise<void> {
    await this.ensureOwn(garageId, id);
    await this.types.remove(garageId, id);
  }

  /** Un type commun appartient à tous les garages : aucun ne peut le changer. */
  private async ensureOwn(
    garageId: string,
    id: string,
  ): Promise<MaintenanceTypeDetails> {
    const type = await this.findOne(garageId, id);
    if (type.shared) {
      throw new ForbiddenException(
        "Ce type d'entretien est commun à tous les garages : il ne peut pas être modifié.",
        { errorCode: 'MAINTENANCE_TYPE_SHARED' },
      );
    }
    return type;
  }

  /** Compare aussi aux types communs, sans tenir compte des majuscules ni des accents. */
  private async ensureLabelIsFree(
    garageId: string,
    label: string,
    ownId?: string,
  ): Promise<void> {
    const types = await this.types.findAll(garageId);
    const taken = types.some(
      (type) =>
        type.id !== ownId &&
        type.label.localeCompare(label, 'fr', { sensitivity: 'base' }) === 0,
    );
    if (taken) {
      throw new ConflictException(LABEL_TAKEN.message, {
        errorCode: LABEL_TAKEN.errorCode,
      });
    }
  }
}
