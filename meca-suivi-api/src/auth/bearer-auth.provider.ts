import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { AuthRepository } from './auth.repository.js';
import type { AuthenticatedUser } from './authenticated-user.js';

/**
 * Reconnaît l'utilisateur à partir de l'en-tête « Authorization: Bearer ».
 * Il est relu en base à chaque requête : une désactivation ou un changement de
 * rôle s'applique aussitôt, sans attendre l'expiration du token.
 */
@Injectable()
export class BearerAuthProvider extends JwtBearerProvider<AuthenticatedUser> {
  constructor(
    private readonly accounts: AuthRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate({ sub }: JwtClaims): Promise<AuthenticatedUser | null> {
    return sub ? this.accounts.findActiveUser(sub) : Promise.resolve(null);
  }
}
