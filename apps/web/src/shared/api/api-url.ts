/**
 * The NestJS API's base address for server-side calls, from API_INTERNAL_URL (read at request time).
 * Tolerates a value typed without the scheme (e.g. "api-production-xxxx.up.railway.app" → https://…).
 */
export function apiBaseUrl(): string {
  const raw = (process.env.API_INTERNAL_URL ?? '').trim().replace(/\/+$/, '');
  if (!raw) return 'http://localhost:4000';
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}
