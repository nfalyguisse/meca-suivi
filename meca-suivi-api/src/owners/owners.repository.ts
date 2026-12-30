import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { OwnerIdentity } from './owners.schemas.js';

@Injectable()
export class OwnersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Ouvre la possession d'un véhicule et crée le compte du propriétaire s'il
   * n'existe pas. Un compte existant n'est pas modifié : il appartient au
   * propriétaire, pas au garage qui l'invite.
   * Renvoie `false` si le véhicule a déjà un propriétaire.
   */
  openOwnership(
    vehicleId: string,
    { email, lastName, firstName }: OwnerIdentity,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      // Une seule demande à la fois par véhicule
      await tx.$queryRaw`SELECT id FROM vehicles WHERE id = ${vehicleId}::uuid FOR NO KEY UPDATE`;
      if (
        (await tx.ownership.count({ where: { vehicleId, endDate: null } })) > 0
      ) {
        return false;
      }
      const owner = await tx.owner.upsert({
        where: { email },
        create: { email, lastName, firstName },
        update: {},
        select: { id: true },
      });
      await tx.ownership.create({ data: { ownerId: owner.id, vehicleId } });
      return true;
    });
  }
}
