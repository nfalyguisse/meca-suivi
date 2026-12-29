import { execSync } from 'node:child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import type { TestProject } from 'vitest/node';
import { PrismaClient } from '../src/generated/prisma/client.js';

// Crée la base de test si besoin, applique les migrations, puis vide les tables
export default async function setup(project: TestProject): Promise<void> {
  const url = project.config.env.DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith('_test')) {
    throw new Error("Refus de vider une base qui n'est pas une base de test");
  }

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    await prisma.$executeRaw`
      TRUNCATE garages, vehicles, owners, maintenance_types CASCADE
    `;
  } finally {
    await prisma.$disconnect();
  }
}
