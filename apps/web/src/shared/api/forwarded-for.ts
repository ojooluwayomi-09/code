/**
 * The visitor's `x-forwarded-for`, to pass on when the website calls the API on their behalf
 * (Server Components, the session refresh in proxy.ts, view counting).
 *
 * Without it, every server-side call reaches the API from the website's own IP, so all visitors
 * would share one rate-limit budget (120 requests a minute for the whole site). The API decides
 * how much of the header to trust with TRUST_PROXY_HOPS.
 */
export function forwardedFor(h: { get(name: string): string | null }): Record<string, string> {
  const xff = h.get('x-forwarded-for') ?? h.get('x-real-ip');
  return xff ? { 'x-forwarded-for': xff } : {};
}
