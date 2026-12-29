import { PasswordHasher } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const UNKNOWN_ID = '00000000-0000-7000-8000-000000000000';
const PASSWORD = 'mot-de-passe-de-test';

describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let garageId: string;
  let otherGarageId: string;

  const url = (id = '', garage = garageId) => `/garages/${garage}/users/${id}`;
  const http = () => request(app.getHttpServer());

  async function createUser(overrides: object = {}, garage = garageId) {
    const response = await http()
      .post(url('', garage))
      .send({
        firstName: 'Awa',
        lastName: 'Martin',
        email: 'awa@example.com',
        role: 'GARAGE_ADMIN',
        password: PASSWORD,
        ...overrides,
      });
    return response;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, PrismaModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages CASCADE`;
    const garage = await prisma.garage.create({ data: { name: 'Garage A' } });
    const other = await prisma.garage.create({ data: { name: 'Garage B' } });
    garageId = garage.id;
    otherGarageId = other.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create a user, store only a password hash and never return it', async () => {
    const response = await createUser({ email: 'Awa@Example.com' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      firstName: 'Awa',
      lastName: 'Martin',
      email: 'awa@example.com',
      role: 'GARAGE_ADMIN',
      active: true,
    });
    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: response.body.id },
    });
    expect(stored.passwordHash).not.toContain(PASSWORD);
    await expect(
      app.get(PasswordHasher).verify(PASSWORD, stored.passwordHash),
    ).resolves.toBe(true);
  });

  it('should keep the users of another garage out of reach', async () => {
    await createUser();
    const { body: other } = await createUser(
      { email: 'autre@example.com' },
      otherGarageId,
    );

    const list = await http().get(url());
    expect(list.body.map((user: { email: string }) => user.email)).toEqual([
      'awa@example.com',
    ]);
    const attempts = [
      await http().get(url(other.id)),
      await http().patch(url(other.id)).send({ firstName: 'Pirate' }),
      await http().delete(url(other.id)),
    ];
    for (const attempt of attempts) {
      expect(attempt.status).toBe(404);
      expect(attempt.body.code).toBe('USER_NOT_FOUND');
    }
    const untouched = await http().get(url(other.id, otherGarageId));
    expect(untouched.body).toEqual(other);
  });

  it('should refuse an email already used, even in another garage', async () => {
    await createUser();

    const response = await createUser({}, otherGarageId);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('should refuse invalid data and an unknown garage', async () => {
    const invalid = await createUser({ role: 'BOSS', password: 'court' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.fields).toEqual(['role', 'password']);

    const unknown = await createUser({}, UNKNOWN_ID);
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe('GARAGE_NOT_FOUND');
  });

  it('should ignore the fields a client must not set', async () => {
    const { body: user } = await createUser();

    await http()
      .patch(url(user.id))
      .send({ firstName: 'Aïcha', garageId: otherGarageId, passwordHash: 'x' });

    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(stored.firstName).toBe('Aïcha');
    expect(stored.garageId).toBe(garageId);
    expect(stored.passwordHash).not.toBe('x');
  });

  it('should close the sessions of a deactivated user', async () => {
    await createUser();
    const { body: staff } = await createUser({
      email: 'staff@example.com',
      role: 'GARAGE_STAFF',
    });
    await prisma.refreshToken.create({
      data: { userId: staff.id, tokenHash: 'hash', expiresAt: new Date() },
    });

    const response = await http().patch(url(staff.id)).send({ active: false });

    expect(response.body.active).toBe(false);
    expect(
      await prisma.refreshToken.count({ where: { userId: staff.id } }),
    ).toBe(0);
  });

  it('should anonymize a deleted user and free its email', async () => {
    await createUser();
    const { body: staff } = await createUser({
      firstName: 'Paul',
      email: 'paul@example.com',
      role: 'GARAGE_STAFF',
    });

    expect((await http().delete(url(staff.id))).status).toBe(204);

    expect((await http().get(url(staff.id))).status).toBe(404);
    expect((await http().get(url())).body).toHaveLength(1);
    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: staff.id },
    });
    expect(stored).toMatchObject({
      firstName: 'Compte',
      lastName: 'supprimé',
      email: `${staff.id}@anonymized.invalid`,
      passwordHash: '!',
      active: false,
      anonymizedAt: expect.any(Date),
    });
    expect((await createUser({ email: 'paul@example.com' })).status).toBe(201);
  });

  it('should always keep an active admin, even with simultaneous requests', async () => {
    const { body: first } = await createUser();
    const lastAdmin = { status: 409, code: 'LAST_ACTIVE_ADMIN' };

    for (const attempt of [
      await http().patch(url(first.id)).send({ role: 'GARAGE_STAFF' }),
      await http().patch(url(first.id)).send({ active: false }),
      await http().delete(url(first.id)),
    ]) {
      expect({ status: attempt.status, code: attempt.body.code }).toEqual(
        lastAdmin,
      );
    }

    const { body: second } = await createUser({ email: 'second@example.com' });
    const results = await Promise.all([
      http().delete(url(first.id)),
      http().delete(url(second.id)),
    ]);
    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([204, 409]);
  });
});
