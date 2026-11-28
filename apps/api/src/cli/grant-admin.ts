// Make someone a reviewer/admin. They must have created an account first.
// Run: pnpm --filter @r2t/api admin:grant reviewer@example.com   (or their verified phone; production: node dist/cli/grant-admin.js <email or phone>)
import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { IdentityFacade } from '../modules/identity';

async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const who = process.argv[2];
  if (!who) throw new Error('Usage: admin:grant <email or verified phone>');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  try {
    const ok = await app.get(IdentityFacade).grantAdmin(who);
    console.log(ok ? `✓ ${who} is now an admin. They may need to sign out and in again.` : `✗ No account for ${who}. Ask them to create an account first.`);
    if (!ok) process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
