import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Range les refresh tokens dans PostgreSQL pour `TokenService`. Seul leur hash
 * est enregistré. Une « famille » réunit les tokens issus d'une même connexion :
 * si l'un d'eux sert deux fois, il a pu être volé et toute la famille est coupée.
 */
@Injectable()
export class RefreshTokensRepository implements RefreshTokenStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(
    tokenHash: string,
  ): Promise<RefreshTokenRecord | undefined> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });
    if (!token?.userId) {
      return undefined;
    }
    return {
      id: token.tokenHash,
      familyId: token.familyId,
      userId: token.userId,
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      familyExpiresAt: token.familyExpiresAt,
      usedAt: token.usedAt ?? undefined,
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const { userId, familyId, createdAt, expiresAt, familyExpiresAt } = record;
    await this.prisma.$transaction([
      // Les sessions terminées de cet utilisateur ne servent plus à rien
      this.prisma.refreshToken.deleteMany({
        where: { userId, familyExpiresAt: { lt: createdAt } },
      }),
      this.prisma.refreshToken.create({
        data: {
          tokenHash: record.id,
          userId,
          familyId,
          createdAt,
          expiresAt,
          familyExpiresAt,
        },
      }),
    ]);
  }

  // Une seule écriture conditionnelle : de deux demandes simultanées, une
  // seule peut consommer le token
  async markRefreshTokenUsed(tokenHash: string, at: Date): Promise<boolean> {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { tokenHash, usedAt: null },
      data: { usedAt: at },
    });
    return count === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // Un seul token révoqué suffit : couvre aussi ceux enregistrés juste après
  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const revoked = await this.prisma.refreshToken.findFirst({
      where: { familyId, revokedAt: { not: null } },
      select: { id: true },
    });
    return revoked !== null;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
