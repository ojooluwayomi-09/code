#!/usr/bin/env node
// One-time local setup for a fresh copy of the project. Safe to run again.
// Run from the project folder:  pnpm bootstrap
//
// It: checks Node and Docker, creates the .env files from the examples (never
// overwrites existing ones), starts Postgres/Redis/Mailpit in Docker, builds the
// shared packages, creates the database tables, and loads the starter data.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let stepNo = 0;
const TOTAL = 6;

function step(title) {
  stepNo += 1;
  console.log(`\n[${stepNo}/${TOTAL}] ${title}`);
}

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  console.error('Setup stopped. See "Troubleshooting" in docs/SETUP-GUIDE.md.');
  process.exit(1);
}

function run(command, { quiet = false } = {}) {
  const result = spawnSync(command, {
    cwd: root,
    shell: true,
    stdio: quiet ? 'pipe' : 'inherit',
    encoding: 'utf8',
  });
  return result.status === 0;
}

// 1. Tools
step('Checking Node.js and Docker');
const major = Number(process.versions.node.split('.')[0]);
if (major < 24) fail(`Node.js 24 or newer is needed. You have ${process.versions.node}. Install the LTS version from https://nodejs.org`);
console.log(`  ✓ Node.js ${process.versions.node}`);
if (!run('docker --version', { quiet: true })) fail('Docker is not installed. Install Docker Desktop from https://www.docker.com/products/docker-desktop/');
if (!run('docker info', { quiet: true })) fail('Docker is installed but not running. Open Docker Desktop, wait until it says "Engine running", then run this again.');
console.log('  ✓ Docker is running');
if (!existsSync(join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'turbo.cmd' : 'turbo'))) {
  fail('The project\'s building blocks are not fully installed. Run "pnpm install" again (it continues where it stopped), then run this again.');
}
console.log('  ✓ Building blocks installed');

// 2. Settings files
step('Creating settings files (.env)');
for (const [example, target] of [
  ['apps/api/.env.example', 'apps/api/.env'],
  ['apps/web/.env.example', 'apps/web/.env.local'],
]) {
  if (existsSync(join(root, target))) {
    console.log(`  • ${target} already exists, left unchanged`);
  } else {
    copyFileSync(join(root, example), join(root, target));
    console.log(`  ✓ created ${target}`);
  }
}

// 3. Database, cache and test mailbox
step('Starting the database, Redis and Mailpit in Docker (the first time downloads ~200 MB)');
if (!run('docker compose -f infra/docker-compose.yml up -d --wait')) {
  fail('Docker could not start the services. If it mentions a port "already allocated", another program is using port 5442, 6389 or 8035.');
}

// 4. Shared code
step('Building the shared packages');
if (!run('pnpm exec turbo run build --filter=@r2t/api^...')) fail('Building the shared packages failed. Did "pnpm install" finish without errors?');

// 5. Database tables
step('Creating the database tables');
if (!run('pnpm --filter @r2t/api exec prisma generate')) fail('Could not generate the database client.');
if (!run('pnpm --filter @r2t/api exec prisma migrate deploy')) fail('Could not create the database tables. Is Docker still running?');

// 6. Starter data
step('Loading starter data');
if (!run('pnpm --filter @r2t/api db:seed')) fail('Could not load the starter data.');

console.log(`
✓ Setup finished.

Next: run  pnpm dev  and wait for "Ready 2 Teach API listening on :4000".
Then open http://localhost:3000 in your browser.
Test emails arrive at http://localhost:8035 (Mailpit).
`);
