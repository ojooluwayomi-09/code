import 'server-only';
import { cookies } from 'next/headers';
import { createApiClient } from '@r2t/api-client';
import { apiBaseUrl } from './api-url';

/** Server-side client for Server Components: talks to NestJS directly, forwarding the user's cookies. */
export const serverApi = createApiClient({
  baseUrl: apiBaseUrl(),
  headers: async () => {
    const jar = await cookies();
    return { cookie: jar.getAll().map((c) => `${c.name}=${c.value}`).join('; ') };
  },
});
