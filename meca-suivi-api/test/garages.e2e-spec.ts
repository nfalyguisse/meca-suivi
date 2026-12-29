import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

type Client = Awaited<ReturnType<typeof signInAs>>;

describe('Garages (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: Client;
  let url: string;
  let otherUrl: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages CASCADE`;
    const garage = await prisma.garage.create({
      data: { name: 'Garage', city: 'Lyon', phone: '0102030405' },
    });
    const other = await prisma.garage.create({
      data: { name: 'Autre garage', siret: '12345678900012' },
    });
    url = `/garages/${garage.id}`;
    otherUrl = `/garages/${other.id}`;
    admin = await signInAs(app, garage.id, 'GARAGE_ADMIN', 'a@example.com');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should update only the given fields, clean them and clear those set to null', async () => {
    const { body: garage } = await admin.http.get(url);

    const updated = await admin.http.patch(url).send({
      name: '  Garage du Port ',
      siret: '999 456 789 00012',
      email: 'Contact@Garage.FR',
      phone: null,
    });

    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({
      ...garage,
      name: 'Garage du Port',
      siret: '99945678900012',
      email: 'contact@garage.fr',
      phone: null,
    });
    expect((await admin.http.get(url)).body).toEqual(updated.body);
  });

  it('should refuse a SIRET already used', async () => {
    const response = await admin.http
      .patch(url)
      .send({ siret: '12345678900012' });

    expect(response.body).toEqual({
      statusCode: 409,
      code: 'SIRET_ALREADY_EXISTS',
      message: 'Un garage utilise déjà ce SIRET.',
    });
  });

  it('should refuse invalid data', async () => {
    const response = await admin.http
      .patch(url)
      .send({ siret: '123', postalCode: '1300', email: 'contact' });

    expect(response.status).toBe(400);
    expect(response.body.fields.toSorted()).toEqual([
      'email',
      'postalCode',
      'siret',
    ]);
  });

  it('should let staff read their garage without changing it', async () => {
    const { garageId } = await prisma.user.findUniqueOrThrow({
      where: { id: admin.id },
    });
    const staff = await signInAs(
      app,
      garageId,
      'GARAGE_STAFF',
      's@example.com',
    );

    expect((await staff.http.get(url)).status).toBe(200);
    const refused = await staff.http.patch(url).send({ name: 'Pirate' });
    expect(refused.body).toEqual({
      statusCode: 403,
      code: 'FORBIDDEN',
      message: "Vous n'avez pas accès à cette ressource.",
    });
    expect((await admin.http.get(url)).body.name).toBe('Garage');
  });

  it('should keep another garage out of reach, even for an admin', async () => {
    expect((await admin.http.get(otherUrl)).status).toBe(403);
    expect(
      (await admin.http.patch(otherUrl).send({ name: 'Pirate' })).status,
    ).toBe(403);
  });
});
