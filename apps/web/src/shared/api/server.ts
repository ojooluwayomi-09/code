import 'server-only';
import { cookies, headers } from 'next/headers';
import { createApiClient } from '@r2t/api-client';
import { apiBaseUrl } from './api-url';
import { forwardedFor } from './forwarded-for';

/** Server-side client for Server Components: talks to NestJS directly, forwarding the user's cookies and IP. */
export const serverApi = createApiClient({
  baseUrl: apiBaseUrl(),
  headers: async () => {
    const [jar, h] = await Promise.all([cookies(), headers()]);
    return { cookie: jar.getAll().map((c) => `${c.name}=${c.value}`).join('; '), ...forwardedFor(h) };
  },
});
