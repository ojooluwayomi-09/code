import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { createApiClient } from '@r2t/api-client';
import { apiBaseUrl } from '@/shared/api/api-url';
import { forwardedFor } from '@/shared/api/forwarded-for';
import { analyticsRoutes, type ViewTarget } from '@r2t/contracts';
import { isBot } from '@r2t/domain';

// Signed-out visitors are told apart by a one-way hash of address + browser, mixed with a random
// value that only lives in this server's memory. The address can't be recovered from what's stored.
const SALT = randomBytes(16).toString('hex');

/**
 * Counts a page view without slowing the page down: the request to the API runs after the
 * response has been sent. Crawlers and link previews are skipped. Call from Server Components.
 */
export async function recordView(target: ViewTarget, slug: string): Promise<void> {
  const h = await headers();
  const ua = h.get('user-agent');
  if (isBot(ua)) return;
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? '';
  const visitorKey = createHash('sha256').update(`${SALT}|${ip}|${ua}`).digest('hex').slice(0, 32);
  // Request data must be read now: it isn't available inside after().
  const cookie = (await cookies()).getAll().map((c) => `${c.name}=${c.value}`).join('; ');
  const fwd = forwardedFor(h);
  after(async () => {
    const api = createApiClient({ baseUrl: apiBaseUrl(), headers: () => ({ cookie, ...fwd }) });
    await api.call(analyticsRoutes.recordView, { target, slug, visitorKey }).catch(() => undefined); // counting must never break a page
  });
}
