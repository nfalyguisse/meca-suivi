import type { UserRole } from '../generated/prisma/enums.js';

/** Utilisateur connecté, relu en base à chaque requête. */
export interface AuthenticatedUser {
  id: string;
  garageId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthenticatedUser;
  }
}
