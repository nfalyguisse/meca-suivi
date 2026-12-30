import { Public } from '@nestjs/authentication';
import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  INestApplication,
  Logger,
  Param,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { z } from 'zod';
import { AppModule } from '../src/app.module.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const UNKNOWN_ID = '00000000-0000-7000-8000-000000000000';
const vehicleSchema = z.object({
  licensePlate: z.string().min(1),
  details: z.object({ mileage: z.number().int() }).optional(),
});

// Contrôleur réservé aux tests : il provoque chaque type d'erreur
@Public()
@Controller('test-errors')
class ErrorsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('validated')
  validated(
    @Body({ schema: vehicleSchema }) body: z.infer<typeof vehicleSchema>,
  ) {
    return body;
  }

  @Get('business')
  business() {
    throw new ConflictException('Une relance existe déjà.', {
      errorCode: 'REMINDER_CONFLICT',
    });
  }

  @Get('unexpected/:token')
  unexpected(@Param('token') _token: string) {
    throw new Error('Panne interne');
  }

  @Post('duplicate')
  async duplicate() {
    const data = { siret: '12345678900011', name: 'Garage', email: 'a@b.fr' };
    await this.prisma.garage.create({ data });
    await this.prisma.garage.create({ data });
  }

  @Post('missing-relation')
  async missingRelation() {
    await this.prisma.customer.create({
      data: {
        garageId: UNKNOWN_ID,
        firstName: 'Jean',
        lastName: 'Secret',
        email: 'jean@example.com',
      },
    });
  }

  @Delete('missing')
  async missing() {
    await this.prisma.vehicle.delete({ where: { id: UNKNOWN_ID } });
  }

  @Delete('in-use')
  async inUse() {
    const garage = await this.prisma.garage.create({
      data: {
        name: 'Garage',
        customers: {
          create: {
            firstName: 'Jean',
            lastName: 'Secret',
            email: 'jean@example.com',
          },
        },
      },
    });
    await this.prisma.garage.delete({ where: { id: garage.id } });
  }

  @Post('check-violation')
  async checkViolation() {
    await this.prisma.garage.create({
      data: {
        name: 'Garage Secret',
        maintenanceRules: {
          create: {
            maintenanceType: { create: { code: 'TEST', label: 'Test' } },
          },
        },
      },
    });
  }
}

describe('API errors (e2e)', () => {
  let app: INestApplication<App>;
  const logError = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);

  const logDebug = vi
    .spyOn(Logger.prototype, 'debug')
    .mockImplementation(() => undefined);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, PrismaModule],
      controllers: [ErrorsController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    // Les autres fichiers de tests peuvent laisser des données
    await app.get(PrismaService).$executeRaw`TRUNCATE garages CASCADE`;
  });

  beforeEach(() => {
    logError.mockClear();
    logDebug.mockClear();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['get', 'business', 409, 'REMINDER_CONFLICT', 'Une relance existe déjà.'],
    ['get', 'unknown-route', 404, 'NOT_FOUND', 'Élément introuvable.'],
    ['post', 'duplicate', 409, 'ALREADY_EXISTS', 'Cet élément existe déjà.'],
    [
      'post',
      'missing-relation',
      409,
      'RELATED_RESOURCE_NOT_FOUND',
      "Un élément lié n'existe pas ou plus.",
    ],
    ['delete', 'missing', 404, 'NOT_FOUND', 'Élément introuvable.'],
    [
      'delete',
      'in-use',
      409,
      'RESOURCE_IN_USE',
      'Cet élément est utilisé ailleurs : il ne peut pas être supprimé.',
    ],
  ] as const)(
    '%s %s should answer %i %s without internal details',
    async (method, path, statusCode, code, message) => {
      const response = await request(app.getHttpServer())[method](
        `/test-errors/${path}`,
      );

      expect(response.status).toBe(statusCode);
      expect(response.body).toEqual({ statusCode, code, message });
    },
  );

  it('should hide an unexpected error but log it without the URL', async () => {
    const response = await request(app.getHttpServer()).get(
      '/test-errors/unexpected/secret-token',
    );

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Une erreur est survenue. Veuillez réessayer plus tard.',
    });
    const logged = String(logError.mock.calls[0][0]);
    expect(logged).toContain('Panne interne');
    expect(logged).toContain('errors.e2e-spec.ts');
    expect(logged).not.toContain('secret-token');
  });

  it('should log the full database error without sending it', async () => {
    const response = await request(app.getHttpServer()).post(
      '/test-errors/check-violation',
    );

    expect(response.status).toBe(500);
    const logged = String(logError.mock.calls[0][0]);
    expect(logged).toContain('maintenance_rules_interval_check');
    expect(logged).toContain('Failing row contains');
    expect(response.body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Une erreur est survenue. Veuillez réessayer plus tard.',
    });
  });

  it('should log the original error of a duplicate', async () => {
    await request(app.getHttpServer()).post('/test-errors/duplicate');

    const logged = logDebug.mock.calls.map(([message]) => String(message));
    expect(logged.join()).toContain('garages_siret_key');
  });

  it('should list the invalid fields', async () => {
    const response = await request(app.getHttpServer())
      .post('/test-errors/validated')
      .send({ licensePlate: '', details: { mileage: 'abc' } });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Certaines données sont invalides.',
      fields: ['licensePlate', 'details.mileage'],
    });
  });

  it('should drop the unknown fields of a valid body', async () => {
    const response = await request(app.getHttpServer())
      .post('/test-errors/validated')
      .send({ licensePlate: 'AA-123-BB', garageId: UNKNOWN_ID });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ licensePlate: 'AA-123-BB' });
  });

  it('should answer 400 to malformed JSON and 413 to a body too large', async () => {
    const malformed = await request(app.getHttpServer())
      .post('/test-errors/validated')
      .type('json')
      .send('{"licensePlate":');
    const tooLarge = await request(app.getHttpServer())
      .post('/test-errors/validated')
      .send({ licensePlate: 'A'.repeat(200_000) });

    expect(malformed.body).toEqual({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'La requête est invalide.',
    });
    expect(tooLarge.body).toEqual({
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Les données envoyées sont trop volumineuses.',
    });
  });
});
