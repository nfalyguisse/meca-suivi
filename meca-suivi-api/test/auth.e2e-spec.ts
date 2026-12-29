import type { INestApplication } from '@nestjs/common';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './test-app.js';

const PASSWORD = 'mot-de-passe-de-test';
const ACCOUNT = {
  garage: { name: 'Garage du Port', siret: '12345678900012' },
  user: {
    firstName: 'Awa',
    lastName: 'Martin',
    email: 'awa@example.com',
    password: PASSWORD,
  },
};

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const http = () => request(app.getHttpServer());
  const signup = (body: object = ACCOUNT) =>
    http().post('/auth/signup').send(body);
  const login = (email: string, password = PASSWORD) =>
    http().post('/auth/login').send({ email, password });
  const refresh = (cookie: string) =>
    http().post('/auth/refresh').set('Cookie', cookie);
  const me = (accessToken: string) =>
    http().get('/auth/me').set('Authorization', `Bearer ${accessToken}`);

  // Une application par test : les compteurs de tentatives repartent de zéro
  beforeEach(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.$executeRaw`TRUNCATE garages CASCADE`;
  });

  afterEach(async () => {
    await app?.close();
  });

  it('should create the garage with its admin and sign them in', async () => {
    const response = await signup();

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      accessToken: expect.any(String),
      expiresIn: 900,
      user: {
        id: expect.any(String),
        garageId: expect.any(String),
        firstName: 'Awa',
        lastName: 'Martin',
        email: 'awa@example.com',
        role: 'GARAGE_ADMIN',
      },
    });
    const { accessToken, user } = response.body;
    expect((await me(accessToken)).body).toEqual(user);

    const garage = await http()
      .get(`/garages/${user.garageId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(garage.body.name).toBe('Garage du Port');
  });

  it('should create nothing when the email or the SIRET is already used', async () => {
    await signup();

    const sameEmail = await signup({
      ...ACCOUNT,
      garage: { name: 'Autre garage' },
    });
    const sameSiret = await signup({
      ...ACCOUNT,
      user: { ...ACCOUNT.user, email: 'autre@example.com' },
    });

    expect(sameEmail.status).toBe(409);
    expect(sameEmail.body.code).toBe('EMAIL_ALREADY_EXISTS');
    expect(sameSiret.status).toBe(409);
    expect(sameSiret.body.code).toBe('SIRET_ALREADY_EXISTS');
    expect(await prisma.garage.count()).toBe(1);
    expect(await prisma.user.count()).toBe(1);
  });

  it('should name the invalid fields of a signup', async () => {
    const response = await signup({ garage: {}, user: { password: 'court' } });

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual(
      expect.arrayContaining(['garage.name', 'user.email', 'user.password']),
    );
  });

  it('should keep the refresh token in a protected cookie, stored only as a hash', async () => {
    await signup();

    const response = await login('Awa@Example.com');

    expect(response.status).toBe(200);
    const [header] = response.get('Set-Cookie') ?? [];
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Strict');
    expect(header).toContain('Path=/auth');
    const token = readCookie(response).split('=')[1];
    expect(JSON.stringify(response.body)).not.toContain(token);
    const stored = await prisma.refreshToken.findMany();
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it('should answer the same way to a wrong password and an unknown email', async () => {
    await signup();

    const wrongPassword = await login(ACCOUNT.user.email, 'mauvais');
    const unknownEmail = await login('inconnu@example.com');

    expect(wrongPassword.body).toEqual({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Email ou mot de passe incorrect.',
    });
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('should block a deactivated user at once', async () => {
    const { body, headers } = await signup();
    await prisma.user.update({
      where: { id: body.user.id },
      data: { active: false },
    });

    expect(headers['set-cookie']).toBeDefined();
    expect((await me(body.accessToken)).status).toBe(401);
    const response = await login(ACCOUNT.user.email);
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('ACCOUNT_DISABLED');
  });

  it('should renew the session, and end it if a refresh token is used twice', async () => {
    const firstCookie = readCookie(await signup());

    const renewed = await refresh(firstCookie);
    expect(renewed.status).toBe(200);
    expect((await me(renewed.body.accessToken)).status).toBe(200);

    const reused = await refresh(firstCookie);
    expect(reused.body).toEqual({
      statusCode: 401,
      code: 'SESSION_EXPIRED',
      message: 'Votre session a expiré. Veuillez vous reconnecter.',
    });
    // Le token suivant est coupé aussi : on ignore qui, du voleur ou de
    // l'utilisateur, le détient
    expect((await refresh(readCookie(renewed))).status).toBe(401);
  });

  it('should end only the current session on logout', async () => {
    const laptop = readCookie(await signup());
    const phone = readCookie(await login(ACCOUNT.user.email));

    const response = await http().post('/auth/logout').set('Cookie', laptop);

    expect(response.status).toBe(204);
    expect(readCookie(response)).toBe('refresh_token=');
    expect((await refresh(laptop)).status).toBe(401);
    expect((await refresh(phone)).status).toBe(200);
    expect((await http().post('/auth/logout')).status).toBe(204);
  });

  it('should limit the attempts on an account without blocking the others', async () => {
    await signup();

    for (let attempt = 0; attempt < 10; attempt++) {
      expect((await login('cible@example.com', 'mauvais')).status).toBe(401);
    }
    const blocked = await login('cible@example.com', 'mauvais');

    expect(blocked.body).toEqual({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
      message: 'Trop de tentatives. Veuillez réessayer plus tard.',
    });
    expect((await login(ACCOUNT.user.email)).status).toBe(200);
  });

  it('should close every route to anonymous callers and forged tokens', async () => {
    const id = '00000000-0000-7000-8000-000000000000';
    const unauthorized = {
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Vous devez être connecté.',
    };

    for (const path of [
      '/auth/me',
      `/garages/${id}`,
      `/garages/${id}/users`,
      '/vehicles?licensePlate=AA-123-BB',
      `/vehicles/${id}`,
    ]) {
      expect((await http().get(path)).body).toEqual(unauthorized);
    }
    expect((await me('faux.jeton.signe')).body).toEqual(unauthorized);
  });
});

/** Extrait « nom=valeur » du cookie reçu, pour le renvoyer. */
function readCookie(response: Response): string {
  const [header = ''] = response.get('Set-Cookie') ?? [];
  return header.split(';')[0];
}
