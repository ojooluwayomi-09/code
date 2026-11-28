#!/usr/bin/env node
/**
 * Data ownership check (docs/PROJECT_STRUCTURE.md, R3).
 * Each prisma/schema/<owner>.prisma declares models owned by apps/api/src/modules/<owner>
 * (or src/core for core.prisma). Fails if any code queries a model it doesn't own,
 * e.g. `this.prisma.user.findMany()` inside modules/jobs.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const API = 'apps/api';
const SCHEMA_DIR = join(API, 'prisma/schema');
const lowerFirst = (s) => s[0].toLowerCase() + s.slice(1);

const ownerOf = new Map(); // prisma accessor (e.g. "otpChallenge") -> owner
for (const file of readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.prisma') && !f.startsWith('_'))) {
  const owner = file.replace('.prisma', '');
  for (const [, name] of readFileSync(join(SCHEMA_DIR, file), 'utf8').matchAll(/^model\s+(\w+)/gm)) {
    ownerOf.set(lowerFirst(name), owner);
  }
}

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  if (f === 'generated' || f === 'node_modules') return [];
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
});

const violations = [];
for (const file of walk(join(API, 'src'))) {
  const rel = relative(join(API, 'src'), file).replaceAll('\\', '/');
  const owner = rel.startsWith('modules/') ? rel.split('/')[1] : rel.startsWith('core/') ? 'core' : null;
  if (!owner) continue;
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/\b(?:prisma|tx|db)\.(\w+)\.(?:find|create|update|upsert|delete|count|aggregate|groupBy)/g)) {
    const modelOwner = ownerOf.get(m[1]);
    if (modelOwner && modelOwner !== owner) {
      const line = src.slice(0, m.index).split('\n').length;
      violations.push(`${API}/src/${rel}:${line}  "${owner}" queries model "${m[1]}" owned by "${modelOwner}". Use ${modelOwner}'s facade instead.`);
    }
  }
}

if (violations.length) {
  console.error(`✗ Data ownership violations:\n${violations.join('\n')}`);
  process.exit(1);
}
console.log(`✓ Data ownership OK (${ownerOf.size} models across ${new Set(ownerOf.values()).size} owners)`);
