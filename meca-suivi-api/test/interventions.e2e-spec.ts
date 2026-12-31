import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

type Client = Awaited<ReturnType<typeof signInAs>>;

describe('Interventions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let staff: Client;
  let otherStaff: Client;
  let garageId: string;
  let otherGarageId: string;
  let vehicleId: string;
  let oilChangeId: string;
  let url: string;
  let otherUrl: string;

  /** Rattache le véhicule à un client du garage, qui suit alors le véhicule. */
  const follow = (id: string) =>
    prisma.customer.create({
      data: {
        garageId: id,
        lastName: 'Client',
        email: 'client@example.com',
        vehicleCustomers: { create: { vehicleId } },
      },
    });
  const create = (body: object = {}, client = staff, base = url) =>
    client.http.post(base).send({
      interventionDate: '2026-06-15',
      mileage: 50_000,
      operations: [{ maintenanceTypeId: oilChangeId }],
      ...body,
    });
  /** Vieillit la saisie pour dépasser le délai de correction. */
  const enteredHoursAgo = (id: string, hours: number) =>
    prisma.intervention.update({
      where: { id },
      data: { createdAt: new Date(Date.now() - hours * 60 * 60 * 1000) },
    });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages, vehicles, maintenance_types CASCADE`;
    const garage = await prisma.garage.create({ data: { name: 'Garage A' } });
    const other = await prisma.garage.create({ data: { name: 'Garage B' } });
    const vehicle = await prisma.vehicle.create({
      data: { licensePlate: 'AA-123-BB' },
    });
    const oilChange = await prisma.maintenanceType.create({
      data: { code: 'OIL_CHANGE', label: 'Vidange' },
    });
    garageId = garage.id;
    otherGarageId = other.id;
    vehicleId = vehicle.id;
    oilChangeId = oilChange.id;
    url = `/garages/${garageId}/vehicles/${vehicleId}/interventions`;
    otherUrl = `/garages/${otherGarageId}/vehicles/${vehicleId}/interventions`;
    staff = await signInAs(app, garageId, 'GARAGE_STAFF', 'a@example.com');
    otherStaff = await signInAs(
      app,
      otherGarageId,
      'GARAGE_STAFF',
      'b@example.com',
    );
    await follow(garageId);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create, read, correct and delete an intervention', async () => {
    const own = await prisma.maintenanceType.create({
      data: { garageId, label: 'Géométrie' },
    });
    const created = await create({
      description: ' Révision complète ',
      operations: [
        { maintenanceTypeId: oilChangeId, comment: 'Huile 5W30' },
        { maintenanceTypeId: own.id },
      ],
    });
    const { id } = created.body;

    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      interventionDate: '2026-06-15',
      mileage: 50_000,
      certificationLevel: 'CERTIFIED_PRO',
      garageName: 'Garage A',
      enteredBy: { firstName: 'Awa', lastName: 'Martin' },
      description: 'Révision complète',
      operations: [
        { comment: null, maintenanceType: { id: own.id, label: 'Géométrie' } },
        {
          comment: 'Huile 5W30',
          maintenanceType: { id: oilChangeId, label: 'Vidange' },
        },
      ],
      editable: true,
    });
    const read = await staff.http.get(`${url}/${id}`);
    expect(read.body).toEqual(created.body);

    // La nouvelle liste remplace l'ancienne, même si un type est conservé
    const corrected = await staff.http.patch(`${url}/${id}`).send({
      description: null,
      operations: [{ maintenanceTypeId: oilChangeId, comment: 'Huile 0W20' }],
    });
    expect(corrected.status).toBe(200);
    expect(corrected.body).toEqual({
      ...created.body,
      description: null,
      operations: [
        {
          comment: 'Huile 0W20',
          maintenanceType: { id: oilChangeId, label: 'Vidange' },
        },
      ],
    });

    expect((await staff.http.delete(`${url}/${id}`)).status).toBe(204);
    const missing = await staff.http.get(`${url}/${id}`);
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('INTERVENTION_NOT_FOUND');
  });

  it('should ignore a garage or an author sent by the client', async () => {
    const created = await create({
      garageId: otherGarageId,
      enteredByUserId: otherStaff.id,
      certificationLevel: 'SELF_MAINTAINED',
    });

    const saved = await prisma.intervention.findUniqueOrThrow({
      where: { id: created.body.id },
    });
    expect(saved).toMatchObject({
      garageId,
      enteredByUserId: staff.id,
      certificationLevel: 'CERTIFIED_PRO',
    });
  });

  it('should share the log with the garages following the vehicle only', async () => {
    const { body: first } = await create();
    for (const attempt of [
      await otherStaff.http.get(otherUrl),
      await otherStaff.http.get(`${otherUrl}/${first.id}`),
      await create({}, otherStaff, otherUrl),
    ]) {
      expect(attempt.status).toBe(403);
      expect(attempt.body.code).toBe('VEHICLE_NOT_FOLLOWED');
    }

    await follow(otherGarageId);
    const second = await create(
      { interventionDate: '2026-07-01', mileage: 51_000 },
      otherStaff,
      otherUrl,
    );
    expect(second.status).toBe(201);
    const log = await otherStaff.http.get(otherUrl);

    expect(log.status).toBe(200);
    // L'autre garage voit le nom du garage, mais pas celui de l'employé
    expect(log.body).toEqual([
      second.body,
      { ...first, enteredBy: null, editable: false },
    ]);
    // Chacun reste dans son garage
    expect((await staff.http.get(otherUrl)).status).toBe(403);
    // Une fois le véhicule parti, le carnet est de nouveau fermé
    await prisma.vehicleCustomer.updateMany({ data: { endDate: new Date() } });
    expect((await otherStaff.http.get(otherUrl)).status).toBe(403);
  });

  it('should let only the author garage correct, for 24 hours', async () => {
    const { body } = await create();
    await follow(otherGarageId);
    const attempts = async (client: Client, base: string) => [
      await client.http.patch(`${base}/${body.id}`).send({ mileage: 1 }),
      await client.http.delete(`${base}/${body.id}`),
    ];

    for (const attempt of await attempts(otherStaff, otherUrl)) {
      expect(attempt.status).toBe(403);
      expect(attempt.body.code).toBe('INTERVENTION_NOT_OWNED');
    }

    await enteredHoursAgo(body.id, 23);
    const inTime = await staff.http
      .patch(`${url}/${body.id}`)
      .send({ mileage: 50_100 });
    expect(inTime.status).toBe(200);

    await enteredHoursAgo(body.id, 25);
    for (const attempt of await attempts(staff, url)) {
      expect(attempt.status).toBe(403);
      expect(attempt.body.code).toBe('INTERVENTION_LOCKED');
    }
    const [frozen] = (await staff.http.get(url)).body;
    expect(frozen).toMatchObject({ mileage: 50_100, editable: false });
  });

  it('should require a confirmation when the mileage does not follow the log', async () => {
    await create({ interventionDate: '2026-01-10', mileage: 40_000 });
    await create({ interventionDate: '2026-06-15', mileage: 50_000 });

    for (const mileage of [39_999, 50_001]) {
      const refused = await create({ interventionDate: '2026-03-01', mileage });
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe('MILEAGE_INCONSISTENT');
    }
    const between = await create({
      interventionDate: '2026-03-01',
      mileage: 45_000,
    });
    expect(between.status).toBe(201);

    // Compteur remplacé : la suite se compare au nouveau kilométrage
    const replaced = await create({
      interventionDate: '2026-07-01',
      mileage: 100,
      confirmMileage: true,
    });
    expect(replaced.status).toBe(201);
    const next = await create({
      interventionDate: '2026-08-01',
      mileage: 1_000,
    });
    expect(next.status).toBe(201);

    // Un kilométrage confirmé n'est pas à reconfirmer s'il ne change pas
    const target = `${url}/${replaced.body.id}`;
    const described = await staff.http
      .patch(target)
      .send({ mileage: 100, description: 'Compteur remplacé' });
    expect(described.status).toBe(200);
    const moved = await staff.http.patch(target).send({ mileage: 200 });
    expect(moved.status).toBe(409);
  });

  it('should keep the entry order for two interventions on the same day', async () => {
    const { body: morning } = await create({ mileage: 50_000 });
    expect((await create({ mileage: 49_000 })).status).toBe(409);
    const { body: evening } = await create({ mileage: 50_010 });

    const log = await staff.http.get(url);
    expect(log.body.map(({ id }: { id: string }) => id)).toEqual([
      evening.id,
      morning.id,
    ]);
    const patch = (mileage: number) =>
      staff.http.patch(`${url}/${morning.id}`).send({ mileage });
    expect((await patch(50_005)).status).toBe(200);
    expect((await patch(50_011)).status).toBe(409);
  });

  it('should refuse the type of another garage', async () => {
    const foreign = await prisma.maintenanceType.create({
      data: { garageId: otherGarageId, label: 'Pare-brise' },
    });
    const operations = [
      { maintenanceTypeId: oilChangeId },
      { maintenanceTypeId: foreign.id },
    ];
    const { body } = await create();

    for (const attempt of [
      await create({ operations }),
      await staff.http.patch(`${url}/${body.id}`).send({ operations }),
    ]) {
      expect(attempt.status).toBe(404);
      expect(attempt.body.code).toBe('MAINTENANCE_TYPE_NOT_FOUND');
    }
  });

  it('should refuse invalid data', async () => {
    const operation = { maintenanceTypeId: oilChangeId };
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const invalid = await create({
      interventionDate: tomorrow.toISOString().slice(0, 10),
      mileage: -1,
      operations: [],
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.fields.toSorted()).toEqual([
      'interventionDate',
      'mileage',
      'operations',
    ]);
    const twice = await create({ operations: [operation, operation] });
    expect(twice.status).toBe(400);
    expect(twice.body.fields).toEqual(['operations']);
  });

  it('should not rename a type already used in a log', async () => {
    const admin = await signInAs(
      app,
      garageId,
      'GARAGE_ADMIN',
      'admin@example.com',
    );
    const type = await prisma.maintenanceType.create({
      data: { garageId, label: 'Géométrie' },
    });
    const rename = (label: string) =>
      admin.http
        .patch(`/garages/${garageId}/maintenance-types/${type.id}`)
        .send({ label });

    expect((await rename('Parallélisme')).status).toBe(200);
    await create({ operations: [{ maintenanceTypeId: type.id }] });
    const refused = await rename('Pneus');
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('MAINTENANCE_TYPE_IN_USE');
  });
});
