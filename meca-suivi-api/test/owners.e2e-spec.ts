import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

type Client = Awaited<ReturnType<typeof signInAs>>;

interface TestGarage {
  staff: Client;
  url: string;
}

describe('Owners (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let garage: TestGarage;
  let otherGarage: TestGarage;
  let vehicleId: string;

  async function createGarage(name: string): Promise<TestGarage> {
    const { id } = await prisma.garage.create({ data: { name } });
    const email = `${name}@example.com`;
    const staff = await signInAs(app, id, 'GARAGE_STAFF', email);
    return { staff, url: `/garages/${id}/customers` };
  }

  /** Crée un client rattaché au véhicule et renvoie l'adresse d'invitation. */
  async function attachCustomer(
    { staff, url }: TestGarage,
    vehicle = vehicleId,
  ) {
    const { body } = await staff.http.post(url).send(PAUL);
    const vehiclesUrl = `${url}/${body.id}/vehicles`;
    await staff.http.post(vehiclesUrl).send({ vehicleId: vehicle });
    return `${vehiclesUrl}/${vehicle}/owner-invitation`;
  }

  async function createVehicle(licensePlate: string) {
    const { id } = await prisma.vehicle.create({ data: { licensePlate } });
    return id;
  }

  const PAUL = {
    lastName: 'Durand',
    firstName: 'Paul',
    email: 'paul@example.com',
  };
  const JULIE = { lastName: 'Petit', email: 'julie@example.com' };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages, vehicles, owners CASCADE`;
    garage = await createGarage('a');
    otherGarage = await createGarage('b');
    vehicleId = await createVehicle('AA-123-BB');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should register the invited person, who may not be the customer', async () => {
    const url = await attachCustomer(garage);

    // Rattacher le client ne crée aucun propriétaire
    expect(await prisma.owner.count()).toBe(0);

    const response = await garage.staff.http.post(url).send(JULIE);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ status: 'ACCEPTED' });
    const owners = await prisma.owner.findMany({
      include: { ownerships: true },
    });
    expect(owners).toMatchObject([
      {
        ...JULIE,
        firstName: null,
        ownerships: [{ vehicleId, endDate: null }],
      },
    ]);
  });

  it('should keep a single account for an owner invited by two garages', async () => {
    await garage.staff.http.post(await attachCustomer(garage)).send(PAUL);
    const secondVehicle = await createVehicle('CC-456-DD');

    const url = await attachCustomer(otherGarage, secondVehicle);
    const invited = await otherGarage.staff.http
      .post(url)
      .send({ lastName: 'Autre nom', email: 'PAUL@example.com' });
    expect(invited.status).toBe(201);

    const owners = await prisma.owner.findMany({
      include: { ownerships: true },
    });
    expect(owners).toHaveLength(1);
    expect(owners[0].lastName).toBe('Durand');
    expect(owners[0].ownerships).toHaveLength(2);
  });

  it('should keep one active owner per vehicle, even with simultaneous invitations', async () => {
    const url = await attachCustomer(garage);
    const otherUrl = await attachCustomer(otherGarage);

    const results = await Promise.all([
      garage.staff.http.post(url).send(PAUL),
      otherGarage.staff.http.post(otherUrl).send(JULIE),
    ]);

    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([201, 409]);
    const refused = results.find(({ status }) => status === 409);
    expect(refused?.body.code).toBe('VEHICLE_ALREADY_OWNED');
    // Le compte de l'invitation refusée n'est pas créé
    expect(await prisma.owner.count()).toBe(1);
  });

  it('should refuse an invitation without the identity of the owner', async () => {
    const url = await attachCustomer(garage);

    const response = await garage.staff.http.post(url).send({});

    expect(response.status).toBe(400);
    expect(response.body.fields.toSorted()).toEqual(['email', 'lastName']);
  });

  it('should refuse a customer who is not attached to the vehicle', async () => {
    const url = await attachCustomer(garage);
    await garage.staff.http.delete(url.replace('/owner-invitation', ''));

    const detached = await garage.staff.http.post(url).send(PAUL);
    expect(detached.status).toBe(404);
    expect(detached.body.code).toBe('VEHICLE_NOT_ATTACHED');
  });

  it('should not let a garage invite the customer of another one', async () => {
    const url = await attachCustomer(garage);
    const borrowed = url.replace(garage.url, otherGarage.url);

    const { http } = otherGarage.staff;
    expect((await http.post(url).send(JULIE)).status).toBe(403);
    expect((await http.post(borrowed).send(JULIE)).body.code).toBe(
      'CUSTOMER_NOT_FOUND',
    );
    expect(await prisma.owner.count()).toBe(0);
  });
});
