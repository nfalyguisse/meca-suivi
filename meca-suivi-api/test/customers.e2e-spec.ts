import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, signInAs } from './test-app.js';

const UNKNOWN_ID = '00000000-0000-7000-8000-000000000000';

type Client = Awaited<ReturnType<typeof signInAs>>;

describe('Customers (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let staff: Client;
  let otherStaff: Client;
  let url: string;
  let otherUrl: string;
  let vehicleId: string;

  async function createCustomer(lastName: string, client = staff, base = url) {
    const response = await client.http
      .post(base)
      .send({ lastName, email: `${lastName}@example.com` });
    return response.body.id as string;
  }
  const attach = (customerId: string, client = staff, base = url) =>
    client.http.post(`${base}/${customerId}/vehicles`).send({ vehicleId });
  const detach = (customerId: string) =>
    staff.http.delete(`${url}/${customerId}/vehicles/${vehicleId}`);
  const editVehicle = (client: Client) =>
    client.http.patch(`/vehicles/${vehicleId}`).send({ make: 'Renault' });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE garages, vehicles CASCADE`;
    const garage = await prisma.garage.create({ data: { name: 'Garage A' } });
    const other = await prisma.garage.create({ data: { name: 'Garage B' } });
    const vehicle = await prisma.vehicle.create({
      data: { licensePlate: 'AA-123-BB' },
    });
    vehicleId = vehicle.id;
    url = `/garages/${garage.id}/customers`;
    otherUrl = `/garages/${other.id}/customers`;
    staff = await signInAs(app, garage.id, 'GARAGE_STAFF', 'a@example.com');
    otherStaff = await signInAs(app, other.id, 'GARAGE_STAFF', 'b@example.com');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create, list, update and delete a customer', async () => {
    const created = await staff.http.post(url).send({
      lastName: ' Durand ',
      email: 'Paul@Example.com',
      phone: '0102030405',
      internalNotes: 'Préfère être appelé le matin',
    });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      lastName: 'Durand',
      firstName: null,
      email: 'paul@example.com',
      phone: '0102030405',
      internalNotes: 'Préfère être appelé le matin',
      remindersOptOut: false,
    });
    const customerUrl = `${url}/${created.body.id}`;

    const updated = await staff.http
      .patch(customerUrl)
      .send({ remindersOptOut: true, phone: null });
    expect(updated.body).toEqual({
      ...created.body,
      remindersOptOut: true,
      phone: null,
    });
    expect((await staff.http.get(url)).body).toEqual([updated.body]);

    await attach(created.body.id);
    expect((await staff.http.delete(customerUrl)).status).toBe(204);
    const missing = await staff.http.get(customerUrl);
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('CUSTOMER_NOT_FOUND');
    expect(await prisma.vehicle.count()).toBe(1);
  });

  it('should refuse invalid data', async () => {
    const empty = await staff.http.post(url).send({});
    expect(empty.status).toBe(400);
    expect(empty.body.fields.toSorted()).toEqual(['email', 'lastName']);

    // L'email est obligatoire : la modification ne peut pas l'effacer
    const id = await createCustomer('Durand');
    for (const email of ['paul', null]) {
      const response = await staff.http.patch(`${url}/${id}`).send({ email });
      expect(response.status).toBe(400);
      expect(response.body.fields).toEqual(['email']);
    }
  });

  it('should keep one customer per email in a garage, even with simultaneous requests', async () => {
    const create = (email: string, base = url, client = staff) =>
      client.http.post(base).send({ lastName: 'Durand', email });

    const results = await Promise.all(
      ['paul@example.com', 'Paul@Example.com', ' paul@example.com '].map(
        (email) => create(email),
      ),
    );
    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([201, 409, 409]);
    const refused = results.find(({ status }) => status === 409);
    expect(refused?.body.code).toBe('CUSTOMER_ALREADY_EXISTS');

    // Un homonyme est accepté, mais ne peut pas prendre l'email d'un autre
    const namesake = await create('autre@example.com');
    expect(namesake.status).toBe(201);
    const updated = await staff.http
      .patch(`${url}/${namesake.body.id}`)
      .send({ email: 'paul@example.com' });
    expect(updated.status).toBe(409);
    // Un client peut garder son propre email
    const unchanged = await staff.http
      .patch(`${url}/${namesake.body.id}`)
      .send({ email: 'autre@example.com' });
    expect(unchanged.status).toBe(200);
    // Un autre garage peut avoir le même client
    const elsewhere = await create('paul@example.com', otherUrl, otherStaff);
    expect(elsewhere.status).toBe(201);
  });

  it('should keep the customers of another garage out of reach', async () => {
    const id = await createCustomer('Secret', otherStaff, otherUrl);

    // Par l'adresse de l'autre garage : accès refusé
    for (const attempt of [
      await staff.http.get(otherUrl),
      await staff.http.get(`${otherUrl}/${id}`),
      await staff.http.get(`${otherUrl}/${id}/vehicles`),
      await attach(id, staff, otherUrl),
    ]) {
      expect(attempt.status).toBe(403);
    }
    // Par l'adresse de son propre garage : client introuvable
    for (const attempt of [
      await staff.http.get(`${url}/${id}`),
      await staff.http.patch(`${url}/${id}`).send({ lastName: 'Pirate' }),
      await staff.http.delete(`${url}/${id}`),
      await staff.http.get(`${url}/${id}/vehicles`),
      await attach(id),
      await detach(id),
    ]) {
      expect(attempt.status).toBe(404);
      expect(attempt.body.code).toBe('CUSTOMER_NOT_FOUND');
    }
    expect((await staff.http.get(url)).body).toEqual([]);
    const untouched = await otherStaff.http.get(`${otherUrl}/${id}`);
    expect(untouched.body.lastName).toBe('Secret');
  });

  it('should attach a vehicle, then close the link and keep its history', async () => {
    const first = await createCustomer('Durand');
    const second = await createCustomer('Petit');

    const attached = await attach(first);
    expect(attached.status).toBe(201);
    expect(attached.body).toMatchObject({
      startDate: new Date().toISOString().slice(0, 10),
      vehicle: { id: vehicleId, licensePlate: 'AA-123-BB' },
    });
    const list = await staff.http.get(`${url}/${first}/vehicles`);
    expect(list.body).toEqual([attached.body]);

    expect((await detach(first)).status).toBe(204);
    expect((await staff.http.get(`${url}/${first}/vehicles`)).body).toEqual([]);
    expect((await detach(first)).body.code).toBe('VEHICLE_NOT_ATTACHED');
    expect((await attach(second)).status).toBe(201);
    expect(await prisma.vehicleCustomer.count()).toBe(2);
  });

  it('should refuse to attach an unknown vehicle', async () => {
    const id = await createCustomer('Durand');

    const response = await staff.http
      .post(`${url}/${id}/vehicles`)
      .send({ vehicleId: UNKNOWN_ID });

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('VEHICLE_NOT_FOUND');
  });

  it('should keep one active customer per vehicle and garage, even with simultaneous requests', async () => {
    const customers = await Promise.all(
      ['Durand', 'Petit', 'Moreau'].map((name) => createCustomer(name)),
    );

    const results = await Promise.all(customers.map((id) => attach(id)));

    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([201, 409, 409]);
    const refused = results.find(({ status }) => status === 409);
    expect(refused?.body.code).toBe('VEHICLE_ALREADY_ATTACHED');

    // Un autre garage peut suivre le même véhicule avec son propre client
    const other = await createCustomer('Durand', otherStaff, otherUrl);
    expect((await attach(other, otherStaff, otherUrl)).status).toBe(201);
  });

  it('should let only the garages following a vehicle update it', async () => {
    // Personne ne le suit encore : une erreur de saisie reste corrigeable
    expect((await editVehicle(staff)).status).toBe(200);

    const customer = await createCustomer('Durand');
    await attach(customer);
    expect((await editVehicle(staff)).status).toBe(200);
    const refused = await editVehicle(otherStaff);
    expect(refused.status).toBe(403);
    expect(refused.body.code).toBe('VEHICLE_NOT_FOLLOWED');
    // La lecture reste partagée
    expect((await otherStaff.http.get(`/vehicles/${vehicleId}`)).status).toBe(
      200,
    );

    const other = await createCustomer('Petit', otherStaff, otherUrl);
    await attach(other, otherStaff, otherUrl);
    expect((await editVehicle(otherStaff)).status).toBe(200);

    await detach(customer);
    expect((await editVehicle(staff)).status).toBe(403);
  });
});
