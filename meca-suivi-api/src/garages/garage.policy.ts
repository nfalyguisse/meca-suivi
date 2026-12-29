import { Policy } from '@nestjs/authorization';
import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';

/** Droits sur un garage : chacun reste dans le sien. */
@Policy()
export class GaragePolicy {
  view(user: AuthenticatedUser | null, garageId: string): boolean {
    return user?.garageId === garageId;
  }

  /** Modifier le garage et gérer son équipe. */
  manage(user: AuthenticatedUser | null, garageId: string): boolean {
    return user?.role === 'GARAGE_ADMIN' && this.view(user, garageId);
  }
}

/** Garage visé par une route qui contient `:garageId`. */
export function targetGarage(context: ExecutionContext): [string] {
  const { params } = context.switchToHttp().getRequest<Request>();
  return [String(params.garageId)];
}
