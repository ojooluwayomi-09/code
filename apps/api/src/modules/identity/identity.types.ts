import type { Role } from '@r2t/contracts';

/** Plain records used inside the module. Prisma types never leave the repositories. */
export interface UserRecord {
  id: string;
  email: string | null;
  emailVerifiedAt: Date | null;
  passwordHash: string | null;
  googleSub: string | null;
  /** Only ever set once verified by SMS code. */
  phone: string | null;
  phoneVerifiedAt: Date | null;
  roles: Role[];
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  createdAt: Date;
  latestTermsVersion: string | null;
}

export interface OtpChallengeRecord {
  id: string;
  phone: string;
  userId: string | null;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
}

export type AuthTokenPurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD';
