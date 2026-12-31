import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

type Client = Awaited<ReturnType<typeof signInAs>>;

describe('Maintenance rules (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: Client;
  let staff: Client;
  let otherAdmin: Client;
  let otherGarageId: string;
  let url: string;
  let otherUrl: string;
  let oilChangeId: string;

  const save = (typeId: string, rule: object, client = admin, base = url) =>
    client.http.put(`${base}/${typeId}`).send(rule);

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages, maintenance_types CASCADE`;
    const garage = await prisma.garage.create({ data: { name: 'Garage A' } });
    const other = await prisma.garage.create({ data: { name: 'Garage B' } });
    const oilChange = await prisma.maintenanceType.create({
      data: {
        code: 'OIL_CHANGE',
        label: 'Vidange',
        defaultIntervalMonths: 12,
        defaultIntervalKm: 15_000,
      },
    });
    otherGarageId = other.id;
    oilChangeId = oilChange.id;
    url = `/garages/${garage.id}/maintenance-rules`;
    otherUrl = `/garages/${other.id}/maintenance-rules`;
    admin = await signInAs(app, garage.id, 'GARAGE_ADMIN', 'a@example.com');
    staff = await signInAs(app, garage.id, 'GARAGE_STAFF', 's@example.com');
    otherAdmin = await signInAs(app, other.id, 'GARAGE_ADMIN', 'b@example.com');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should apply the defaults, then the rule of the garage, then the defaults again', async () => {
    const byDefault = {
      maintenanceType: { id: oilChangeId, label: 'Vidange', shared: true },
      intervalMonths: 12,
      intervalKm: 15_000,
      reminderLeadDays: 30,
      active: true,
      source: 'DEFAULT',
    };
    const initial = await staff.http.get(url);
    expect(initial.status).toBe(200);
    expect(initial.body).toEqual([byDefault]);

    const saved = await save(oilChangeId, {
      intervalMonths: 24,
      reminderLeadDays: 45,
    });
    expect(saved.status).toBe(201);
    // La règle remplace tout : le kilométrage par défaut ne s'y mélange pas
    expect(saved.body).toEqual({
      ...byDefault,
      intervalMonths: 24,
      intervalKm: null,
      reminderLeadDays: 45,
      source: 'GARAGE',
    });
    expect((await staff.http.get(url)).body).toEqual([saved.body]);
    const replaced = await save(oilChangeId, { intervalKm: 20_000 });
    expect(replaced.status).toBe(200);
    expect((await staff.http.get(url)).body).toEqual([replaced.body]);
    expect(replaced.body).toMatchObject({
      intervalMonths: null,
      intervalKm: 20_000,
      reminderLeadDays: 30,
    });
    // L'autre garage garde les valeurs par défaut
    expect((await otherAdmin.http.get(otherUrl)).body).toEqual([byDefault]);

    const reset = () => admin.http.delete(`${url}/${oilChangeId}`);
    expect((await reset()).status).toBe(204);
    expect((await staff.http.get(url)).body).toEqual([byDefault]);
    expect((await reset()).status).toBe(204);
  });

  it('should give no interval to a type of the garage until it has a rule', async () => {
    const own = await admin.http
      .post(url.replace('rules', 'types'))
      .send({ label: 'Nettoyage FAP' });
    const applied = async () => (await staff.http.get(url)).body[1];

    expect(await applied()).toEqual({
      maintenanceType: {
        id: own.body.id,
        label: 'Nettoyage FAP',
        shared: false,
      },
      intervalMonths: null,
      intervalKm: null,
      reminderLeadDays: 30,
      active: true,
      source: 'NONE',
    });
    await save(own.body.id, { intervalKm: 80_000 });
    expect(await applied()).toMatchObject({
      intervalKm: 80_000,
      source: 'GARAGE',
    });
  });

  it('should keep one rule per type, even with simultaneous requests', async () => {
    const results = await Promise.all(
      [6, 12, 24].map((intervalMonths) =>
        save(oilChangeId, { intervalMonths, active: false }),
      ),
    );

    // Une seule requête crée la règle, les autres la remplacent
    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([200, 200, 201]);
    expect(await prisma.maintenanceRule.count()).toBe(1);
    const [rule] = (await staff.http.get(url)).body;
    expect(rule).toMatchObject({ active: false, source: 'GARAGE' });
  });

  it('should require at least one valid interval', async () => {
    const empty = await save(oilChangeId, { active: false });
    expect(empty.status).toBe(400);
    expect(empty.body.fields.toSorted()).toEqual([
      'intervalKm',
      'intervalMonths',
    ]);

    const invalid = await save(oilChangeId, {
      intervalMonths: 0,
      reminderLeadDays: -1,
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.fields.toSorted()).toEqual([
      'intervalMonths',
      'reminderLeadDays',
    ]);
  });

  it('should refuse a rule on the type of another garage', async () => {
    const foreign = await prisma.maintenanceType.create({
      data: { garageId: otherGarageId, label: 'Géométrie' },
    });

    const saved = await save(foreign.id, { intervalMonths: 12 });
    const reset = await admin.http.delete(`${url}/${foreign.id}`);

    for (const attempt of [saved, reset]) {
      expect(attempt.status).toBe(404);
      expect(attempt.body.code).toBe('MAINTENANCE_TYPE_NOT_FOUND');
    }
    expect((await staff.http.get(url)).body).toHaveLength(1);
  });

  it('should let only the admin of the garage change its rules', async () => {
    const rule = { intervalMonths: 12 };

    for (const attempt of [
      await save(oilChangeId, rule, staff),
      await staff.http.delete(`${url}/${oilChangeId}`),
      await save(oilChangeId, rule, admin, otherUrl),
      await admin.http.get(otherUrl),
    ]) {
      expect(attempt.status).toBe(403);
    }
    expect(await prisma.maintenanceRule.count()).toBe(0);
  });
});
