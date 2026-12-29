import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// Les tests e2e utilisent une base séparée, suffixée par _test
const testDatabaseUrl = new URL(process.env.DATABASE_URL ?? '');
testDatabaseUrl.pathname += '_test';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: './test/setup-database.ts',
    env: {
      DATABASE_URL: testDatabaseUrl.href,
      JWT_SECRET: 'secret-reserve-aux-tests-automatises',
    },
    // Les fichiers partagent la même base : ils s'exécutent l'un après l'autre
    fileParallelism: false,
  },
});
