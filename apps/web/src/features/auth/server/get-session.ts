import 'server-only';
import { redirect } from 'next/navigation';
import { ApiError } from '@r2t/api-client';
import { identityRoutes, type Role, type SessionUser } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

/** The signed-in user, or null. Never throws for "not signed in". */
export async function getSession(): Promise<SessionUser | null> {
  try {
    return await serverApi.call(identityRoutes.me);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

/** Use at the top of protected pages. Redirects to sign-in, terms (new Google accounts), or onboarding if roles are missing. */
export async function requireSession(options: { role?: Role } = {}): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect('/sign-in');
  if (user.needsTermsConsent) redirect('/onboarding/terms');
  if (user.roles.length === 0) redirect('/onboarding/roles');
  if (options.role && !user.roles.includes(options.role)) redirect('/account');
  return user;
}

/** Which sign-in buttons to show. Falls back to email-only if the API is unreachable. */
export async function getAuthProviders(): Promise<{ google: boolean }> {
  return serverApi.call(identityRoutes.providers).catch(() => ({ google: false }));
}
