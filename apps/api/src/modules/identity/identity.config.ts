/** Tunables for sign-in & sessions (PROJECT_STRUCTURE.md, R8). Change here only. */
export const IDENTITY_CONFIG = {
  // Phone verification codes
  otpTtlSeconds: 10 * 60,
  otpResendSeconds: 60,
  otpMaxPerHour: 5,
  otpMaxAttempts: 5,
  // Sessions
  accessTokenTtlSeconds: 15 * 60,
  /** How often the in-memory list of suspended accounts is reloaded from the database. */
  suspendedCacheMs: 60_000,
  refreshTokenTtlDays: 30,
  // Email links
  verifyEmailTtlHours: 48,
  resetPasswordTtlMinutes: 60,
} as const;
