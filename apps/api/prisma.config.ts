import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  // One schema file per module (PROJECT_STRUCTURE.md, R3).
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations', seed: 'node dist/seed.js' },
  datasource: { url: env('DATABASE_URL') },
});
