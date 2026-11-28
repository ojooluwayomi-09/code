'use client';
import { createApiClient } from '@r2t/api-client';

/** Browser-side client: same origin (Next rewrites /api to NestJS), refreshes the session on 401. */
export const api = createApiClient({ baseUrl: '', autoRefresh: true });
