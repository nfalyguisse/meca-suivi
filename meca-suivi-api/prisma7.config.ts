import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Lecture directe : la génération du client doit marcher sans base (CI, Docker)
    url: process.env['DATABASE_URL'],
  },
});
