import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  // One schema file per module (PROJECT_STRUCTURE.md, R3).
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations', seed: 'node dist/seed.js' },
  // `prisma generate` runs during Docker builds, where there's no database (and no DATABASE_URL);
  // it doesn't connect, so a placeholder is fine there. Migrations and the app always have the real URL.
  datasource: { url: process.env.DATABASE_URL ?? 'postgresql://placeholder@localhost:5432/placeholder' },
});
