import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Database constraints (e2e)', () => {
  let moduleRef: TestingModule;
  let prisma: PrismaService;
  let garageId: string;
  let userId: string;
  let ownerId: string;
  let maintenanceTypeId: string;
  let vehicleId: string;
  let vehicleCount = 0;

  const interventionDate = new Date('2026-12-24');
  const expiresAt = new Date('2027-01-24');

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule],
    }).compile();
    await moduleRef.init();
    prisma = moduleRef.get(PrismaService);

    const garage = await prisma.garage.create({
      data: {
        name: 'Garage Test',
        users: {
          create: {
            email: 'staff@garage.test',
            passwordHash: 'hash',
            lastName: 'Doe',
            firstName: 'Sam',
            role: 'GARAGE_STAFF',
          },
        },
      },
      include: { users: true },
    });
    garageId = garage.id;
    userId = garage.users[0].id;

    const owner = await prisma.owner.create({
      data: { email: 'seller@owner.test' },
    });
    ownerId = owner.id;

    const maintenanceType = await prisma.maintenanceType.create({
      data: { code: 'OIL_CHANGE', label: 'Vidange' },
    });
    maintenanceTypeId = maintenanceType.id;
  });

  // Un véhicule neuf par test, pour que les tests restent indépendants
  beforeEach(async () => {
    vehicleCount += 1;
    const licensePlate = `AA-${String(vehicleCount).padStart(3, '0')}-AA`;
    const vehicle = await prisma.vehicle.create({ data: { licensePlate } });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  describe('interventions', () => {
    it('should accept a certified intervention with its operations', async () => {
      const intervention = await prisma.intervention.create({
        data: {
          vehicleId,
          garageId,
          enteredByUserId: userId,
          interventionDate,
          mileage: 42_000,
          certificationLevel: 'CERTIFIED_PRO',
          operations: { create: { maintenanceTypeId } },
        },
        include: { operations: true },
      });

      expect(intervention.operations).toHaveLength(1);
    });

    it('should reject a certified intervention without garage', async () => {
      await expect(
        prisma.intervention.create({
          data: {
            vehicleId,
            enteredByUserId: userId,
            interventionDate,
            mileage: 1,
            certificationLevel: 'CERTIFIED_PRO',
          },
        }),
      ).rejects.toThrow('interventions_garage_check');
    });

    it('should reject an intervention without author', async () => {
      await expect(
        prisma.intervention.create({
          data: {
            vehicleId,
            interventionDate,
            mileage: 1,
            certificationLevel: 'SELF_MAINTAINED',
          },
        }),
      ).rejects.toThrow('interventions_owner_author_check');
    });

    it('should reject a negative mileage', async () => {
      await expect(
        prisma.intervention.create({
          data: {
            vehicleId,
            enteredByOwnerId: ownerId,
            interventionDate,
            mileage: -1,
            certificationLevel: 'SELF_MAINTAINED',
          },
        }),
      ).rejects.toThrow('interventions_mileage_check');
    });

    it('should refuse to delete the author of an intervention', async () => {
      const author = await prisma.owner.create({
        data: { email: 'author@owner.test' },
      });
      await prisma.intervention.create({
        data: {
          vehicleId,
          enteredByOwnerId: author.id,
          interventionDate,
          mileage: 1,
          certificationLevel: 'SELF_MAINTAINED',
        },
      });

      await expect(
        prisma.owner.delete({ where: { id: author.id } }),
      ).rejects.toThrow('interventions_entered_by_owner_id_fkey');
    });
  });

  it('should allow only one active owner per vehicle', async () => {
    const buyer = await prisma.owner.create({
      data: { email: 'buyer@owner.test' },
    });
    const current = await prisma.ownership.create({
      data: { ownerId, vehicleId },
    });

    await expect(
      prisma.ownership.create({ data: { ownerId: buyer.id, vehicleId } }),
    ).rejects.toMatchObject({ code: 'P2002' });

    // Une fois la possession clôturée, l'acheteur peut prendre la suite
    await prisma.ownership.update({
      where: { id: current.id },
      data: { endDate: new Date() },
    });
    await expect(
      prisma.ownership.create({ data: { ownerId: buyer.id, vehicleId } }),
    ).resolves.toMatchObject({ endDate: null });
  });

  it('should reject a reminder for the customer of another garage', async () => {
    const customer = await prisma.customer.create({
      data: { garageId, lastName: 'Martin', email: 'client@example.com' },
    });
    const otherGarage = await prisma.garage.create({
      data: { name: 'Autre garage' },
    });
    const reminder = {
      vehicleId,
      customerId: customer.id,
      maintenanceTypeId,
      dueDate: expiresAt,
    };

    await expect(
      prisma.reminder.create({ data: { ...reminder, garageId } }),
    ).resolves.toMatchObject({ status: 'PENDING_APPROVAL' });
    await expect(
      prisma.reminder.create({
        data: { ...reminder, garageId: otherGarage.id },
      }),
    ).rejects.toThrow('reminders_customer_id_garage_id_fkey');
  });

  it('should reject a maintenance rule without interval', async () => {
    await expect(
      prisma.maintenanceRule.create({ data: { garageId, maintenanceTypeId } }),
    ).rejects.toThrow('maintenance_rules_interval_check');
  });

  it('should reject a pending transfer without buyer email', async () => {
    await expect(
      prisma.transfer.create({
        data: { vehicleId, sellerId: ownerId, tokenHash: 't1', expiresAt },
      }),
    ).rejects.toThrow('transfers_buyer_email_check');
  });

  it('should reject a refresh token linked to two accounts', async () => {
    await expect(
      prisma.refreshToken.create({
        data: {
          userId,
          ownerId,
          tokenHash: 'r1',
          familyId: 'f1',
          expiresAt,
          familyExpiresAt: expiresAt,
        },
      }),
    ).rejects.toThrow('refresh_tokens_account_check');
  });
});
