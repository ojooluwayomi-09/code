import 'server-only';
import { cookies } from 'next/headers';
import { createApiClient } from '@r2t/api-client';

/** Server-side client for Server Components: talks to NestJS directly, forwarding the user's cookies. */
export const serverApi = createApiClient({
  baseUrl: process.env.API_INTERNAL_URL ?? 'http://localhost:4000',
  headers: async () => {
    const jar = await cookies();
    return { cookie: jar.getAll().map((c) => `${c.name}=${c.value}`).join('; ') };
  },
});
