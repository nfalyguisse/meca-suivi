import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('PrismaService (e2e)', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule],
    }).compile();
    await moduleRef.init();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it('should query the PostgreSQL database', async () => {
    const rows = await moduleRef.get(PrismaService).$queryRaw<
      { result: number }[]
    >`SELECT 1 AS result`;

    expect(rows).toEqual([{ result: 1 }]);
  });

  it('should refuse to start when the database is unreachable', async () => {
    const unreachable = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule],
    })
      .overrideProvider(ConfigService)
      .useValue({
        getOrThrow: () => 'postgresql://user:password@localhost:1/unreachable',
      })
      .compile();

    await expect(unreachable.init()).rejects.toThrow();
  });
});
