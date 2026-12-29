import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const UNKNOWN_ID = '00000000-0000-7000-8000-000000000000';

describe('Garages (e2e)', () => {
  let app: INestApplication<App>;

  const post = (body: object) =>
    request(app.getHttpServer()).post('/garages').send(body);
  const get = (id: string) =>
    request(app.getHttpServer()).get(`/garages/${id}`);
  const patch = (id: string, body: object) =>
    request(app.getHttpServer()).patch(`/garages/${id}`).send(body);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, PrismaModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  // Les autres fichiers de tests peuvent laisser des données liées aux garages
  beforeEach(async () => {
    await app.get(PrismaService).$executeRaw`TRUNCATE garages CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create a garage with cleaned values, then read it', async () => {
    const created = await post({
      name: '  Garage du Port ',
      siret: '123 456 789 00012',
      postalCode: '13002',
      email: 'Contact@Garage.FR',
    });

    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      name: 'Garage du Port',
      siret: '12345678900012',
      address: null,
      postalCode: '13002',
      city: null,
      phone: null,
      email: 'contact@garage.fr',
    });

    const found = await get(created.body.id);
    expect(found.status).toBe(200);
    expect(found.body).toEqual(created.body);
  });

  it('should update only the given fields and clear those set to null', async () => {
    const { body: garage } = await post({
      name: 'Garage',
      city: 'Lyon',
      phone: '0102030405',
    });

    const updated = await patch(garage.id, { city: 'Paris', phone: null });

    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({ ...garage, city: 'Paris', phone: null });
  });

  it('should refuse a SIRET already used, on creation and update', async () => {
    const siret = '12345678900012';
    await post({ name: 'Premier', siret });
    const { body: other } = await post({ name: 'Second' });
    const conflict = {
      statusCode: 409,
      code: 'SIRET_ALREADY_EXISTS',
      message: 'Un garage utilise déjà ce SIRET.',
    };

    expect((await post({ name: 'Copie', siret })).body).toEqual(conflict);
    expect((await patch(other.id, { siret })).body).toEqual(conflict);
  });

  it('should refuse invalid data', async () => {
    const response = await post({
      siret: '123',
      postalCode: '1300',
      email: 'contact',
    });

    expect(response.status).toBe(400);
    expect(response.body.fields.toSorted()).toEqual([
      'email',
      'name',
      'postalCode',
      'siret',
    ]);
  });

  it('should answer 404 for an unknown garage and 400 for a malformed id', async () => {
    expect((await get(UNKNOWN_ID)).body.code).toBe('GARAGE_NOT_FOUND');
    expect((await patch(UNKNOWN_ID, { name: 'X' })).status).toBe(404);
    expect((await get('abc')).status).toBe(400);
  });
});
