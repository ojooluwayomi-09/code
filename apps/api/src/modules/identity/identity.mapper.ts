import { CURRENT_TERMS_VERSION, type SessionUser } from '@r2t/contracts';
import type { UserRecord } from './identity.types';

export const toSessionUser = (u: UserRecord): SessionUser => ({
  id: u.id,
  email: u.email,
  emailVerified: u.emailVerifiedAt !== null,
  phone: u.phone,
  phoneVerified: u.phoneVerifiedAt !== null,
  hasPassword: u.passwordHash !== null,
  hasGoogle: u.googleSub !== null,
  roles: u.roles,
  needsTermsConsent: u.latestTermsVersion !== CURRENT_TERMS_VERSION,
  createdAt: u.createdAt.toISOString(),
});
