import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateUser } from './users.schemas.js';

// Seuls ces champs sortent de l'API : jamais le hash du mot de passe
const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  active: true,
} satisfies Prisma.UserSelect;

export type UserDetails = Prisma.UserGetPayload<{ select: typeof userSelect }>;

export interface TeamChange {
  before: UserDetails;
  activeAdminCount: number;
}

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(
    garageId: string,
    { password: _password, ...profile }: CreateUser,
    passwordHash: string,
  ): Promise<UserDetails> {
    return this.prisma.user.create({
      data: { ...profile, garageId, passwordHash },
      select: userSelect,
    });
  }

  findAll(garageId: string): Promise<UserDetails[]> {
    return this.prisma.user.findMany({
      where: { garageId, anonymizedAt: null },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
      select: userSelect,
    });
  }

  findOne(garageId: string, id: string): Promise<UserDetails | null> {
    return this.prisma.user.findFirst({
      where: { id, garageId, anonymizedAt: null },
      select: userSelect,
    });
  }

  /**
   * Modifie un utilisateur, puis soumet l'équipe obtenue à `check` : si elle
   * lève une erreur, la modification est annulée. Renvoie `null` si
   * l'utilisateur n'existe pas dans ce garage.
   */
  update(
    garageId: string,
    id: string,
    data: Prisma.UserUpdateInput,
    check: (change: TeamChange) => void,
  ): Promise<UserDetails | null> {
    return this.prisma.$transaction(async (tx) => {
      // Une seule modification d'équipe à la fois par garage : sinon, deux
      // gérants pourraient se retirer mutuellement au même moment
      await tx.$queryRaw`SELECT id FROM garages WHERE id = ${garageId}::uuid FOR NO KEY UPDATE`;

      const before = await tx.user.findFirst({
        where: { id, garageId, anonymizedAt: null },
        select: userSelect,
      });
      if (!before) {
        return null;
      }
      const updated = await tx.user.update({
        where: { id },
        data,
        select: userSelect,
      });
      const activeAdminCount = await tx.user.count({
        where: { garageId, role: 'GARAGE_ADMIN', active: true },
      });
      check({ before, activeAdminCount });
      return updated;
    });
  }
}
