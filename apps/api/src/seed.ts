// Seeds reference data every environment needs. Safe to run repeatedly.
// Run: pnpm --filter @r2t/api db:seed   (production: node dist/seed.js)
import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './core/database/generated/client';
import { seedFeatureFlags } from './core/feature-flags/feature-flags.seed';

async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    console.log(`✓ feature flags: ${await seedFeatureFlags(prisma)}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
