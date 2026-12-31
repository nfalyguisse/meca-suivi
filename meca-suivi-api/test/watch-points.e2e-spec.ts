import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

type Client = Awaited<ReturnType<typeof signInAs>>;

describe('Watch points (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let staff: Client;
  let otherStaff: Client;
  let vehicleId: string;
  let url: string;
  let otherUrl: string;

  const create = (description: string, client = staff, base = url) =>
    client.http.post(base).send({ description });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages, vehicles, maintenance_types CASCADE`;
    const vehicle = await prisma.vehicle.create({
      data: { licensePlate: 'AA-123-BB' },
    });
    vehicleId = vehicle.id;
    // Les deux garages suivent le même véhicule
    const createGarage = (name: string) =>
      prisma.garage.create({
        data: {
          name,
          customers: {
            create: {
              lastName: 'Client',
              email: 'client@example.com',
              vehicleCustomers: { create: { vehicleId } },
            },
          },
        },
      });
    const garage = await createGarage('Garage A');
    const other = await createGarage('Garage B');
    url = `/garages/${garage.id}/vehicles/${vehicleId}/watch-points`;
    otherUrl = `/garages/${other.id}/vehicles/${vehicleId}/watch-points`;
    staff = await signInAs(app, garage.id, 'GARAGE_STAFF', 'a@example.com');
    otherStaff = await signInAs(app, other.id, 'GARAGE_STAFF', 'b@example.com');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create, edit and delete a watch point', async () => {
    const created = await create(' Plaquettes avant à surveiller ');
    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      description: 'Plaquettes avant à surveiller',
      resolved: false,
      createdAt: expect.any(String),
      resolvedAt: null,
      createdBy: { firstName: 'Awa', lastName: 'Martin' },
    });

    const target = `${url}/${created.body.id}`;
    const edited = await staff.http
      .patch(target)
      .send({ description: 'Plaquettes à changer' });
    expect(edited.status).toBe(200);
    expect(edited.body).toEqual({
      ...created.body,
      description: 'Plaquettes à changer',
    });

    expect((await staff.http.delete(target)).status).toBe(204);
    const missing = await staff.http.delete(target);
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('WATCH_POINT_NOT_FOUND');
  });

  it('should date the resolution, keep that date and allow reopening', async () => {
    const { body } = await create('Fuite légère');
    const patch = (data: object) =>
      staff.http.patch(`${url}/${body.id}`).send(data);

    const resolved = await patch({
      resolved: true,
      resolvedAt: '2020-01-01T00:00:00.000Z',
    });
    expect(resolved.body.resolved).toBe(true);
    const age = Date.now() - Date.parse(resolved.body.resolvedAt);
    expect(Math.abs(age)).toBeLessThan(60_000);

    const again = await patch({ resolved: true, description: 'Fuite réparée' });
    expect(again.body.resolvedAt).toBe(resolved.body.resolvedAt);

    const reopened = await patch({ resolved: false });
    expect(reopened.body).toMatchObject({ resolved: false, resolvedAt: null });
  });

  it('should list open points first, then the newest', async () => {
    await create('Ancien');
    await create('Récent');
    const { body } = await create('Résolu');
    await staff.http.patch(`${url}/${body.id}`).send({ resolved: true });

    const list = await staff.http.get(url);
    expect(
      list.body.map(({ description }: { description: string }) => description),
    ).toEqual(['Récent', 'Ancien', 'Résolu']);
  });

  it('should stay private to its garage, even on a shared vehicle', async () => {
    const { body } = await create('Client pressé');

    expect((await otherStaff.http.get(otherUrl)).body).toEqual([]);
    for (const attempt of [
      await otherStaff.http
        .patch(`${otherUrl}/${body.id}`)
        .send({ resolved: true }),
      await otherStaff.http.delete(`${otherUrl}/${body.id}`),
    ]) {
      expect(attempt.status).toBe(404);
      expect(attempt.body.code).toBe('WATCH_POINT_NOT_FOUND');
    }
    expect((await otherStaff.http.get(url)).status).toBe(403);
    expect((await staff.http.get(url)).body).toEqual([body]);
  });

  it('should require the garage to follow the vehicle', async () => {
    const { body } = await create('Batterie faible');
    await prisma.vehicleCustomer.updateMany({ data: { endDate: new Date() } });

    for (const attempt of [
      await staff.http.get(url),
      await create('Autre'),
      await staff.http.patch(`${url}/${body.id}`).send({ resolved: true }),
      await staff.http.delete(`${url}/${body.id}`),
    ]) {
      expect(attempt.status).toBe(403);
      expect(attempt.body.code).toBe('VEHICLE_NOT_FOLLOWED');
    }
  });

  it('should refuse an empty description', async () => {
    const invalid = await create('  ');
    expect(invalid.status).toBe(400);
    expect(invalid.body.fields).toEqual(['description']);
  });
});
