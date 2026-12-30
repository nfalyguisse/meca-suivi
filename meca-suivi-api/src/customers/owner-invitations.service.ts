import { ConflictException, Injectable } from '@nestjs/common';
import { OwnersRepository } from '../owners/owners.repository.js';
import type { OwnerIdentity } from '../owners/owners.schemas.js';
import { VehicleCustomersService } from './vehicle-customers.service.js';

/** Ne dit rien du compte propriétaire : il n'appartient pas au garage. */
export interface OwnerInvitation {
  status: 'ACCEPTED';
}

@Injectable()
export class OwnerInvitationsService {
  constructor(
    private readonly owners: OwnersRepository,
    private readonly links: VehicleCustomersService,
  ) {}

  /**
   * Donne au propriétaire l'accès au carnet du véhicule. Ce peut être une autre
   * personne que le client : son conjoint, par exemple.
   */
  async invite(
    garageId: string,
    customerId: string,
    vehicleId: string,
    owner: OwnerIdentity,
  ): Promise<OwnerInvitation> {
    await this.links.checkAttached(garageId, customerId, vehicleId);
    // TODO : envoyer un email et attendre l'accord du propriétaire. D'ici là,
    // l'invitation est acceptée automatiquement : à remplacer avant la mise en
    // production.
    if (!(await this.owners.openOwnership(vehicleId, owner))) {
      throw new ConflictException(
        'Ce véhicule a déjà un propriétaire enregistré.',
        { errorCode: 'VEHICLE_ALREADY_OWNED' },
      );
    }
    return { status: 'ACCEPTED' };
  }
}
