import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC is needed so NestJS decorators/metadata work inside tests.
export default defineConfig({
  test: { include: ['src/**/*.spec.ts'], globals: false },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
