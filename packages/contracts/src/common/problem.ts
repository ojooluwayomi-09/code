import { z } from 'zod';

/**
 * Stable error codes. The UI switches on these, never on message text.
 * Add new codes freely; never rename or remove one that is in use.
 */
export const ErrorCode = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  RATE_LIMITED: 'RATE_LIMITED',
  FEATURE_DISABLED: 'FEATURE_DISABLED',
  INTERNAL: 'INTERNAL',
  // identity
  OTP_INVALID: 'OTP_INVALID',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  EMAIL_IN_USE: 'EMAIL_IN_USE',
  PHONE_IN_USE: 'PHONE_IN_USE',
  TOKEN_INVALID: 'TOKEN_INVALID',
  /** Applying/publishing needs a confirmed email and phone; `errors` lists which are missing. */
  VERIFICATION_REQUIRED: 'VERIFICATION_REQUIRED',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_TOO_MANY_ATTEMPTS: 'OTP_TOO_MANY_ATTEMPTS',
  SESSION_INVALID: 'SESSION_INVALID',
  TERMS_REQUIRED: 'TERMS_REQUIRED',
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  // teachers / schools
  PROFILE_NOT_FOUND: 'PROFILE_NOT_FOUND',
  PORTFOLIO_FULL: 'PORTFOLIO_FULL',
  SCHOOL_NOT_FOUND: 'SCHOOL_NOT_FOUND',
  NOT_A_SCHOOL_MEMBER: 'NOT_A_SCHOOL_MEMBER',
  VERIFICATION_ALREADY_REQUESTED: 'VERIFICATION_ALREADY_REQUESTED',
  // media
  UPLOAD_NOT_FOUND: 'UPLOAD_NOT_FOUND',
  UPLOAD_INVALID: 'UPLOAD_INVALID',
  // verification
  ALREADY_VERIFIED: 'ALREADY_VERIFIED',
  CHECK_NOT_FOUND: 'CHECK_NOT_FOUND',
  NOT_AWAITING_REVIEW: 'NOT_AWAITING_REVIEW',
  // messaging
  CONVERSATION_NOT_FOUND: 'CONVERSATION_NOT_FOUND',
  CONVERSATION_CLOSED: 'CONVERSATION_CLOSED',
  // moderation
  REPORT_TARGET_NOT_FOUND: 'REPORT_TARGET_NOT_FOUND',
  ALREADY_REPORTED: 'ALREADY_REPORTED',
  CANNOT_REPORT_SELF: 'CANNOT_REPORT_SELF',
  REPORT_LIMIT_REACHED: 'REPORT_LIMIT_REACHED',
  REPORT_CASE_NOT_FOUND: 'REPORT_CASE_NOT_FOUND',
  // scheduling
  INTERVIEW_NOT_FOUND: 'INTERVIEW_NOT_FOUND',
  INTERVIEW_NOT_ALLOWED: 'INTERVIEW_NOT_ALLOWED',
  INVALID_SLOTS: 'INVALID_SLOTS',
  // jobs
  JOB_NOT_FOUND: 'JOB_NOT_FOUND',
  JOB_INCOMPLETE: 'JOB_INCOMPLETE',
  // applications
  ILLEGAL_TRANSITION: 'ILLEGAL_TRANSITION',
  APPLICATION_NOT_FOUND: 'APPLICATION_NOT_FOUND',
  ALREADY_APPLIED: 'ALREADY_APPLIED',
  PROFILE_INCOMPLETE: 'PROFILE_INCOMPLETE',
  JOB_NOT_ACCEPTING: 'JOB_NOT_ACCEPTING',
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** RFC 7807 problem+json body returned by the API for every error. */
export const ProblemDetailsSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: z.string(),
  detail: z.string().optional(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  traceId: z.string().optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;
