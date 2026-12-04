import type { NextConfig } from 'next';

/** Sent with every page. (The API sets its own with helmet.) A Content-Security-Policy is still to do. */
const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, // only our own pages may embed us (the admin document viewer does)
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // Browsers ignore this over plain http (local development), so it's safe everywhere.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

const config: NextConfig = {
  // /api/* is forwarded to NestJS by src/app/api/[...path]/route.ts at request time
  // (the browser only ever talks to this origin, so session cookies stay first-party).
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
};

export default config;
