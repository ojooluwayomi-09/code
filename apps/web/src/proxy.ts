import { NextResponse, type NextRequest } from 'next/server';
import { API_PREFIX, CSRF_HEADER, SESSION_COOKIES } from '@r2t/contracts';
import { apiBaseUrl } from '@/shared/api/api-url';
import { forwardedFor } from '@/shared/api/forwarded-for';


/**
 * Runs before protected pages render:
 *  - no session cookies at all → send to /sign-in
 *  - access cookie expired but refresh cookie present → refresh now, so Server Components
 *    see a valid session (they can't set cookies themselves).
 * Real authorisation still happens in the API.
 */
export async function proxy(req: NextRequest) {
  const access = req.cookies.get(SESSION_COOKIES.access)?.value;
  const refresh = req.cookies.get(SESSION_COOKIES.refresh)?.value;

  if (!access && !refresh) {
    const url = req.nextUrl.clone();
    url.pathname = '/sign-in';
    url.search = '';
    return NextResponse.redirect(url);
  }
  if (access || !refresh) return NextResponse.next();

  const res = await fetch(`${apiBaseUrl()}${API_PREFIX}/auth/refresh`, {
    method: 'POST',
    headers: { cookie: `${SESSION_COOKIES.refresh}=${refresh}`, [CSRF_HEADER]: '1', ...forwardedFor(req.headers) },
  }).catch(() => null);

  if (!res?.ok) {
    const out = NextResponse.redirect(new URL('/sign-in', req.url));
    out.cookies.delete(SESSION_COOKIES.refresh);
    return out;
  }

  // Pass the fresh cookies to this request (for Server Components) and to the browser.
  const setCookies = res.headers.getSetCookie();
  const jar = new Map(req.cookies.getAll().map((c) => [c.name, c.value] as const));
  for (const c of setCookies) {
    const pair = c.split(';')[0] ?? '';
    const i = pair.indexOf('=');
    if (i > 0) jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
  const headers = new Headers(req.headers);
  headers.set('cookie', [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
  const out = NextResponse.next({ request: { headers } });
  for (const c of setCookies) out.headers.append('set-cookie', c);
  return out;
}

// Must be literal strings (Next.js reads this at build time). Add new signed-in areas here.
export const config = {
  matcher: ['/teacher', '/teacher/:path*', '/school', '/school/:path*', '/account', '/account/:path*', '/onboarding', '/onboarding/:path*', '/admin', '/admin/:path*', '/notifications', '/messages', '/messages/:path*'],
};
