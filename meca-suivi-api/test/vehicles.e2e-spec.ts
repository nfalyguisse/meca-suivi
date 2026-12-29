import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

const UNKNOWN_ID = '00000000-0000-7000-8000-000000000000';
const VIN = 'VF1RFB00X56789012';

describe('Vehicles (e2e)', () => {
  let app: INestApplication<App>;
  let staff: Awaited<ReturnType<typeof signInAs>>;

  const http = () => staff.http;
  const post = (body: object) => http().post('/vehicles').send(body);
  const patch = (id: string, body: object) =>
    http().patch(`/vehicles/${id}`).send(body);

  beforeAll(async () => {
    app = await createTestApp();
    const prisma = app.get(PrismaService);
    await prisma.$executeRaw`TRUNCATE garages CASCADE`;
    const garage = await prisma.garage.create({ data: { name: 'Garage' } });
    staff = await signInAs(app, garage.id, 'GARAGE_STAFF', 's@example.com');
  });

  beforeEach(async () => {
    await app.get(PrismaService).$executeRaw`TRUNCATE vehicles CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create a vehicle, then find it by id and by any writing of its plate', async () => {
    const created = await post({
      licensePlate: 'aa123bb',
      vin: VIN.toLowerCase(),
      make: 'Renault',
      model: 'Clio',
      firstRegistrationDate: '2015-03-29',
    });

    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      licensePlate: 'AA-123-BB',
      vin: VIN,
      make: 'Renault',
      model: 'Clio',
      engine: null,
      firstRegistrationDate: '2015-03-29',
    });
    const byId = await http().get(`/vehicles/${created.body.id}`);
    expect(byId.body).toEqual(created.body);
    const byPlate = await http()
      .get('/vehicles')
      .query({ licensePlate: 'aa 123 bb' });
    expect(byPlate.body).toEqual(created.body);
  });

  it('should refuse a plate or a VIN already used, naming the right one', async () => {
    await post({ licensePlate: '123 ABC 75', vin: VIN });
    const { body: other } = await post({ licensePlate: 'CC-456-DD' });

    const samePlate = await post({ licensePlate: '123abc75' });
    expect(samePlate.status).toBe(409);
    expect(samePlate.body.code).toBe('LICENSE_PLATE_ALREADY_EXISTS');

    const sameVin = await patch(other.id, { vin: VIN });
    expect(sameVin.status).toBe(409);
    expect(sameVin.body.code).toBe('VIN_ALREADY_EXISTS');
  });

  it('should update only the given fields and clear those set to null', async () => {
    const { body: vehicle } = await post({
      licensePlate: 'AA-123-BB',
      make: 'Renault',
      firstRegistrationDate: '2015-03-29',
    });

    const engine = await patch(vehicle.id, { engine: '1.5 dCi' });
    expect(engine.status).toBe(200);
    expect(engine.body).toEqual({ ...vehicle, engine: '1.5 dCi' });

    const cleared = await patch(vehicle.id, { firstRegistrationDate: null });
    expect(cleared.body.firstRegistrationDate).toBeNull();
    expect(cleared.body.make).toBe('Renault');
  });

  it('should refuse invalid data and a search without a plate', async () => {
    const invalid = await post({
      licensePlate: ' - ',
      vin: '123',
      firstRegistrationDate: '2999-01-01',
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.fields).toEqual([
      'licensePlate',
      'vin',
      'firstRegistrationDate',
    ]);
    expect((await http().get('/vehicles')).status).toBe(400);
  });

  it('should answer 404 for an unknown vehicle', async () => {
    for (const response of [
      await http().get(`/vehicles/${UNKNOWN_ID}`),
      await http().get('/vehicles').query({ licensePlate: 'ZZ-999-ZZ' }),
      await patch(UNKNOWN_ID, { make: 'Renault' }),
    ]) {
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('VEHICLE_NOT_FOUND');
    }
  });
});
