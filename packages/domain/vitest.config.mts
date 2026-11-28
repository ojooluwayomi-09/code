import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/**/index.ts'],
      // Business rules must be fully tested (PROJECT_STRUCTURE.md, R5).
      thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
    },
  },
});
