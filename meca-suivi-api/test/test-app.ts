import { PasswordHasher, TokenService } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import type { UserRole } from '../src/generated/prisma/enums.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** Lance l'API complète, avec un hachage de mot de passe allégé. */
export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule, PrismaModule],
  })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  await app.init();
  return app;
}

/** Crée un utilisateur en base et renvoie un client HTTP connecté à son nom. */
export async function signInAs(
  app: INestApplication<App>,
  garageId: string,
  role: UserRole,
  email: string,
) {
  const user = await app.get(PrismaService).user.create({
    data: {
      garageId,
      role,
      email,
      firstName: 'Awa',
      lastName: 'Martin',
      passwordHash: '!',
    },
  });
  const { accessToken } = await app.get(TokenService).issue(user.id);
  const http = request
    .agent(app.getHttpServer())
    .set('Authorization', `Bearer ${accessToken}`);
  return { id: user.id, http };
}
