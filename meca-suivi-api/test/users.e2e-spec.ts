import { PasswordHasher } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

const PASSWORD = 'mot-de-passe-de-test';

type Client = Awaited<ReturnType<typeof signInAs>>;

describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let garageId: string;
  let otherGarageId: string;
  let admin: Client;
  let otherAdmin: Client;

  const url = (id = '', garage = garageId) => `/garages/${garage}/users/${id}`;

  function createUser(overrides: object = {}) {
    return admin.http.post(url()).send({
      firstName: 'Paul',
      lastName: 'Durand',
      email: 'paul@example.com',
      role: 'GARAGE_STAFF',
      password: PASSWORD,
      ...overrides,
    });
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages CASCADE`;
    const garage = await prisma.garage.create({ data: { name: 'Garage A' } });
    const other = await prisma.garage.create({ data: { name: 'Garage B' } });
    garageId = garage.id;
    otherGarageId = other.id;
    admin = await signInAs(app, garageId, 'GARAGE_ADMIN', 'awa@example.com');
    otherAdmin = await signInAs(
      app,
      otherGarageId,
      'GARAGE_ADMIN',
      'bea@example.com',
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create a user, store only a password hash and never return it', async () => {
    const response = await createUser({ email: 'Paul@Example.com' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      firstName: 'Paul',
      lastName: 'Durand',
      email: 'paul@example.com',
      role: 'GARAGE_STAFF',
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
    const list = await admin.http.get(url());
    expect(list.body.map((user: { id: string }) => user.id)).toEqual([
      admin.id,
    ]);

    // Par l'adresse de l'autre garage : accès refusé
    const otherUrl = url(otherAdmin.id, otherGarageId);
    for (const attempt of [
      await admin.http.get(url('', otherGarageId)),
      await admin.http.post(url('', otherGarageId)).send({}),
      await admin.http.get(otherUrl),
      await admin.http.patch(otherUrl).send({ firstName: 'Pirate' }),
      await admin.http.delete(otherUrl),
    ]) {
      expect(attempt.status).toBe(403);
    }
    // Par l'adresse de son propre garage : utilisateur introuvable
    for (const attempt of [
      await admin.http.get(url(otherAdmin.id)),
      await admin.http.patch(url(otherAdmin.id)).send({ firstName: 'Pirate' }),
      await admin.http.delete(url(otherAdmin.id)),
    ]) {
      expect(attempt.status).toBe(404);
      expect(attempt.body.code).toBe('USER_NOT_FOUND');
    }
    const untouched = await otherAdmin.http.get(otherUrl);
    expect(untouched.body).toMatchObject({ firstName: 'Awa', active: true });
  });

  it('should keep staff away from the team', async () => {
    const staff = await signInAs(
      app,
      garageId,
      'GARAGE_STAFF',
      'staff@example.com',
    );

    for (const attempt of [
      await staff.http.get(url()),
      await staff.http.patch(url(staff.id)).send({ role: 'GARAGE_ADMIN' }),
      await staff.http.delete(url(admin.id)),
    ]) {
      expect(attempt.status).toBe(403);
    }
  });

  it('should refuse an email already used, even in another garage', async () => {
    const response = await createUser({ email: 'bea@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('should refuse invalid data', async () => {
    const response = await createUser({ role: 'BOSS', password: 'court' });

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual(['role', 'password']);
  });

  it('should ignore the fields a client must not set', async () => {
    const { body: user } = await createUser();

    await admin.http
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
    const staff = await signInAs(
      app,
      garageId,
      'GARAGE_STAFF',
      'staff@example.com',
    );
    const sessions = { where: { userId: staff.id } };
    expect(await prisma.refreshToken.count(sessions)).toBe(1);

    const response = await admin.http
      .patch(url(staff.id))
      .send({ active: false });

    expect(response.body.active).toBe(false);
    expect(await prisma.refreshToken.count(sessions)).toBe(0);
    expect((await staff.http.get('/auth/me')).status).toBe(401);
  });

  it('should anonymize a deleted user and free its email', async () => {
    const { body: staff } = await createUser();

    expect((await admin.http.delete(url(staff.id))).status).toBe(204);

    expect((await admin.http.get(url(staff.id))).status).toBe(404);
    expect((await admin.http.get(url())).body).toHaveLength(1);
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
    expect((await createUser()).status).toBe(201);
  });

  it('should always keep an active admin, even with simultaneous requests', async () => {
    const lastAdmin = { status: 409, code: 'LAST_ACTIVE_ADMIN' };

    for (const attempt of [
      await admin.http.patch(url(admin.id)).send({ role: 'GARAGE_STAFF' }),
      await admin.http.patch(url(admin.id)).send({ active: false }),
      await admin.http.delete(url(admin.id)),
    ]) {
      expect({ status: attempt.status, code: attempt.body.code }).toEqual(
        lastAdmin,
      );
    }

    // Deux gérants qui se retirent au même moment : l'un des deux doit rester
    const second = await signInAs(
      app,
      garageId,
      'GARAGE_ADMIN',
      'second@example.com',
    );
    const results = await Promise.all([
      admin.http.delete(url(admin.id)),
      second.http.delete(url(second.id)),
    ]);
    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([204, 409]);
  });
});
