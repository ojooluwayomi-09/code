import type { NotificationKind } from '@r2t/contracts';

/**
 * Which channels each alert uses (decision 13). Everything also appears in-app.
 * SMS costs money, so it's only for the moments a teacher or school must not miss.
 */
export const CHANNELS: Record<NotificationKind, { email: boolean; sms: boolean }> = {
  APPLICATION_RECEIVED: { email: true, sms: false },
  APPLICATION_VIEWED: { email: false, sms: false },
  SHORTLISTED: { email: true, sms: false },
  INTERVIEW_INVITE: { email: true, sms: true },
  OFFER: { email: true, sms: true },
  HIRED: { email: true, sms: true },
  NOT_SELECTED: { email: true, sms: false },
  WITHDRAWN: { email: false, sms: false },
  NEW_MATCHING_JOB: { email: true, sms: false },
  CHECK_APPROVED: { email: false, sms: false },
  CHECK_REJECTED: { email: true, sms: false },
  BADGE_EARNED: { email: true, sms: false },
  SCHOOL_VERIFIED: { email: true, sms: false },
  SCHOOL_NOT_VERIFIED: { email: true, sms: false },
  NEW_MESSAGE: { email: true, sms: false },
  INTERVIEW_TIMES: { email: true, sms: false },
  INTERVIEW_BOOKED: { email: true, sms: false },
  INTERVIEW_CANCELLED: { email: true, sms: false },
  INTERVIEW_REMINDER: { email: true, sms: false },
  REPORT_REVIEWED: { email: true, sms: false },
  CONTENT_HIDDEN: { email: true, sms: false },
  CONTENT_RESTORED: { email: true, sms: false },
};

export const NOTIFICATIONS_CONFIG = {
  /** Give up on an email/SMS after this many tries (marked FAILED; the in-app alert still exists). */
  maxAttempts: 5,
  /** Wait 1, 2, 4, 8… minutes between retries. */
  retryBaseMs: 60_000,
  batchSize: 20,
  /** The bell shows this many. */
  listLimit: 50,
} as const;
