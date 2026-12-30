import { Can } from '@nestjs/authorization';
import { Body, Controller, Param, Post } from '@nestjs/common';
import { GaragePolicy, targetGarage } from '../garages/garage.policy.js';
import { garageIdSchema } from '../garages/garages.schemas.js';
import {
  ownerIdentitySchema,
  type OwnerIdentity,
} from '../owners/owners.schemas.js';
import { vehicleIdSchema } from '../vehicles/vehicles.schemas.js';
import { customerIdSchema } from './customers.schemas.js';
import {
  OwnerInvitationsService,
  type OwnerInvitation,
} from './owner-invitations.service.js';

@Controller(
  'garages/:garageId/customers/:customerId/vehicles/:vehicleId/owner-invitation',
)
@Can(GaragePolicy, 'access', targetGarage)
export class OwnerInvitationsController {
  constructor(private readonly invitations: OwnerInvitationsService) {}

  @Post()
  invite(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('customerId', { schema: customerIdSchema }) customerId: string,
    @Param('vehicleId', { schema: vehicleIdSchema }) vehicleId: string,
    @Body({ schema: ownerIdentitySchema }) owner: OwnerIdentity,
  ): Promise<OwnerInvitation> {
    return this.invitations.invite(garageId, customerId, vehicleId, owner);
  }
}
