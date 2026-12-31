import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

type Client = Awaited<ReturnType<typeof signInAs>>;

describe('Maintenance types (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: Client;
  let staff: Client;
  let otherAdmin: Client;
  let garageId: string;
  let url: string;
  let otherUrl: string;
  let sharedId: string;

  const create = (label: string, client = admin, base = url) =>
    client.http.post(base).send({ label });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages, vehicles, maintenance_types CASCADE`;
    const garage = await prisma.garage.create({ data: { name: 'Garage A' } });
    const other = await prisma.garage.create({ data: { name: 'Garage B' } });
    const shared = await prisma.maintenanceType.create({
      data: { code: 'OIL_CHANGE', label: 'Vidange', defaultIntervalMonths: 12 },
    });
    garageId = garage.id;
    sharedId = shared.id;
    url = `/garages/${garage.id}/maintenance-types`;
    otherUrl = `/garages/${other.id}/maintenance-types`;
    admin = await signInAs(app, garage.id, 'GARAGE_ADMIN', 'a@example.com');
    staff = await signInAs(app, garage.id, 'GARAGE_STAFF', 's@example.com');
    otherAdmin = await signInAs(app, other.id, 'GARAGE_ADMIN', 'b@example.com');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should list the shared types, then those of the garage only', async () => {
    const own = await create(' Nettoyage FAP ');
    expect(own.status).toBe(201);
    expect(own.body).toEqual({
      id: expect.any(String),
      label: 'Nettoyage FAP',
      defaultIntervalMonths: null,
      defaultIntervalKm: null,
      shared: false,
    });
    await create('Géométrie', otherAdmin, otherUrl);

    const list = await staff.http.get(url);

    expect(list.status).toBe(200);
    expect(list.body).toEqual([
      {
        id: sharedId,
        label: 'Vidange',
        defaultIntervalMonths: 12,
        defaultIntervalKm: null,
        shared: true,
      },
      own.body,
    ]);
  });

  it('should refuse a label already in the list, whatever its case and accents', async () => {
    const { body: own } = await create('Géométrie');

    for (const label of ['VIDANGE', 'geometrie']) {
      const refused = await create(label);
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe('MAINTENANCE_TYPE_ALREADY_EXISTS');
    }
    const renamed = await admin.http
      .patch(`${url}/${own.id}`)
      .send({ label: 'vidange' });
    expect(renamed.status).toBe(409);
    // Corriger la casse de son propre type reste possible
    const corrected = await admin.http
      .patch(`${url}/${own.id}`)
      .send({ label: 'géométrie' });
    expect(corrected.body.label).toBe('géométrie');
    // Un autre garage peut utiliser le même nom
    expect((await create('Géométrie', otherAdmin, otherUrl)).status).toBe(201);
  });

  it('should keep one type per label, even with simultaneous requests', async () => {
    const results = await Promise.all([
      create('Géométrie'),
      create('Géométrie'),
      create('Géométrie'),
    ]);

    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([201, 409, 409]);
  });

  it('should protect the shared types and those of another garage', async () => {
    const { body: foreign } = await create('Géométrie', otherAdmin, otherUrl);

    for (const [id, status, code] of [
      [sharedId, 403, 'MAINTENANCE_TYPE_SHARED'],
      [foreign.id, 404, 'MAINTENANCE_TYPE_NOT_FOUND'],
    ]) {
      const updated = await admin.http.patch(`${url}/${id}`).send({
        label: 'Pirate',
      });
      const deleted = await admin.http.delete(`${url}/${id}`);
      for (const attempt of [updated, deleted]) {
        expect(attempt.status).toBe(status);
        expect(attempt.body.code).toBe(code);
      }
    }
    expect((await admin.http.get(otherUrl)).status).toBe(403);
    expect((await create('Pirate', admin, otherUrl)).status).toBe(403);
  });

  it('should let only the admin change the list', async () => {
    const { body: own } = await create('Géométrie');

    for (const attempt of [
      await create('Pneus', staff),
      await staff.http.patch(`${url}/${own.id}`).send({ label: 'Pneus' }),
      await staff.http.delete(`${url}/${own.id}`),
    ]) {
      expect(attempt.status).toBe(403);
    }
  });

  it('should delete a type with its rule, unless an intervention uses it', async () => {
    const { body: own } = await create('Géométrie');
    await prisma.maintenanceRule.create({
      data: { garageId, maintenanceTypeId: own.id, intervalMonths: 24 },
    });
    const intervention = await prisma.intervention.create({
      data: {
        vehicle: { create: { licensePlate: 'AA-123-BB' } },
        garage: { connect: { id: garageId } },
        enteredByUser: { connect: { id: admin.id } },
        interventionDate: new Date('2026-12-24'),
        mileage: 42_000,
        certificationLevel: 'CERTIFIED_PRO',
        operations: { create: { maintenanceTypeId: own.id } },
      },
    });

    const refused = await admin.http.delete(`${url}/${own.id}`);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('RESOURCE_IN_USE');
    expect(await prisma.maintenanceRule.count()).toBe(1);

    await prisma.intervention.delete({ where: { id: intervention.id } });
    expect((await admin.http.delete(`${url}/${own.id}`)).status).toBe(204);
    expect(await prisma.maintenanceRule.count()).toBe(0);
    expect((await staff.http.get(url)).body).toHaveLength(1);
  });

  it('should refuse invalid data', async () => {
    const response = await create(' ');

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual(['label']);
  });

  it('should keep the code and the default intervals for the shared types', async () => {
    const own = { label: 'Propre', garageId };
    for (const [data, constraint] of [
      [{ label: 'Commun sans code' }, 'code_check'],
      [{ ...own, code: 'OWN' }, 'code_check'],
      [{ ...own, defaultIntervalKm: 80_000 }, 'default_interval_check'],
    ] as const) {
      await expect(prisma.maintenanceType.create({ data })).rejects.toThrow(
        `maintenance_types_${constraint}`,
      );
    }
  });
});
