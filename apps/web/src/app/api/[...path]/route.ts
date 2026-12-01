import type { NextRequest } from 'next/server';
import { apiBaseUrl } from '@/shared/api/api-url';

/**
 * Forwards every /api/* request to the NestJS API, so the browser only ever talks to this site and
 * session cookies stay first-party.
 *
 * Done here at request time (not as a next.config rewrite) because rewrites are fixed when the site
 * is BUILT: if API_INTERNAL_URL wasn't available during the build, every API call failed. This reads
 * it on each request, and also streams large uploads, which rewrites limit to 10 MB.
 */
export const dynamic = 'force-dynamic';

/** Headers that describe a single connection and must not be passed on. */
const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'transfer-encoding', 'te', 'trailer', 'upgrade', 'proxy-authorization', 'proxy-authenticate',
  'host', 'content-length', 'accept-encoding',
]);

async function forward(req: NextRequest): Promise<Response> {
  const target = new URL(req.nextUrl.pathname + req.nextUrl.search, apiBaseUrl());

  const headers = new Headers();
  req.headers.forEach((value, key) => { if (!HOP_BY_HOP.has(key)) headers.set(key, value); });

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  let res: Response;
  try {
    res = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      redirect: 'manual',
      cache: 'no-store',
      // Needed to stream a request body (uploads) with Node's fetch.
      ...(hasBody ? { duplex: 'half' } : {}),
    } as RequestInit);
  } catch {
    return Response.json(
      { type: 'about:blank', title: 'The service is temporarily unavailable. Please try again in a moment.', status: 502, code: 'UPSTREAM_UNAVAILABLE' },
      { status: 502, headers: { 'content-type': 'application/problem+json' } },
    );
  }

  const out = new Headers();
  // fetch has already decompressed the body, so the encoding/length headers no longer apply.
  res.headers.forEach((value, key) => {
    if (!HOP_BY_HOP.has(key) && key !== 'content-encoding' && key !== 'set-cookie') out.set(key, value);
  });
  for (const cookie of res.headers.getSetCookie()) out.append('set-cookie', cookie);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
}

export { forward as DELETE, forward as GET, forward as HEAD, forward as PATCH, forward as POST, forward as PUT };
