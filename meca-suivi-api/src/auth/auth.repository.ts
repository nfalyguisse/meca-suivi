import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Signup } from './auth.schemas.js';
import type { AuthenticatedUser } from './authenticated-user.js';

const authenticatedUserSelect = {
  id: true,
  garageId: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;

export interface Credentials {
  user: AuthenticatedUser;
  active: boolean;
  passwordHash: string;
}

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Crée le garage et son gérant ensemble : si l'un échoue, rien n'est créé. */
  async createGarageWithAdmin(
    { garage, user: { password: _password, ...profile } }: Signup,
    passwordHash: string,
  ): Promise<AuthenticatedUser> {
    const created = await this.prisma.garage.create({
      data: {
        ...garage,
        users: { create: { ...profile, passwordHash, role: 'GARAGE_ADMIN' } },
      },
      select: { users: { select: authenticatedUserSelect } },
    });
    return created.users[0];
  }

  async findCredentials(email: string): Promise<Credentials | null> {
    const found = await this.prisma.user.findUnique({
      where: { email },
      select: { ...authenticatedUserSelect, active: true, passwordHash: true },
    });
    if (!found) {
      return null;
    }
    const { active, passwordHash, ...user } = found;
    return { user, active, passwordHash };
  }

  findActiveUser(id: string): Promise<AuthenticatedUser | null> {
    return this.prisma.user.findUnique({
      where: { id, active: true },
      select: authenticatedUserSelect,
    });
  }
}
