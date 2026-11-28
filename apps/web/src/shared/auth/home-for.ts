import type { Role } from '@r2t/contracts';

/** Where a signed-in user lands, based on their roles. */
export function homeFor(roles: readonly Role[]): string {
  if (roles.length === 0) return '/onboarding/roles';
  if (roles.includes('TEACHER')) return '/teacher/dashboard';
  if (roles.includes('SCHOOL_MEMBER')) return '/school/dashboard';
  if (roles.includes('ADMIN')) return '/admin';
  return '/account';
}
