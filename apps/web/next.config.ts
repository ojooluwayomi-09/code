import type { NextConfig } from 'next';

const config: NextConfig = {
  // /api/* is forwarded to NestJS by src/app/api/[...path]/route.ts at request time
  // (the browser only ever talks to this origin, so session cookies stay first-party).
  poweredByHeader: false,
};

export default config;
