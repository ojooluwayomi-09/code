import { createHmac, timingSafeEqual } from 'node:crypto';

/** Compact signed token for local-disk upload/download links: base64url(payload).hmac */
export interface LocalTokenPayload {
  op: 'put' | 'get';
  bucket: 'public' | 'private';
  key: string;
  mime?: string;
  exp: number; // unix seconds
}

export function signLocalToken(p: LocalTokenPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(p)).toString('base64url');
  const mac = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

export function verifyLocalToken(token: string, secret: string, nowSec: number): LocalTokenPayload | null {
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(mac, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString()) as LocalTokenPayload;
    return p.exp > nowSec ? p : null;
  } catch {
    return null;
  }
}
