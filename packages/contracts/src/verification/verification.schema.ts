import { z } from 'zod';
import { defineRoute } from '../common/route';
import { SchoolVerificationStatusSchema } from '../schools/school.schema';
import { BadgeTierSchema } from '../teachers/profile.schema';

/** The three documents a teacher needs for the Verified badge (decision 5, ADR 0006). */
export const CheckTypeSchema = z.enum(['ID_DOCUMENT', 'DEGREE', 'TRCN']);
export type CheckType = z.infer<typeof CheckTypeSchema>;
export const CHECK_LABELS: Record<CheckType, string> = {
  ID_DOCUMENT: 'Government ID',
  DEGREE: 'Degree or NCE certificate',
  TRCN: 'TRCN certificate',
};

export const CheckStatusSchema = z.enum(['IN_REVIEW', 'VERIFIED', 'REJECTED']);
export type CheckStatus = z.infer<typeof CheckStatusSchema>;

export const SubmitCheckSchema = z.object({
  type: CheckTypeSchema,
  /** A completed VERIFICATION_DOCUMENT upload. */
  assetId: z.string().uuid(),
  /** TRCN registration number; optional for other documents. */
  documentNumber: z.string().trim().max(40).optional(),
}).refine((c) => c.type !== 'TRCN' || (c.documentNumber?.length ?? 0) >= 4, { message: 'Enter your TRCN registration number', path: ['documentNumber'] });
export type SubmitCheck = z.infer<typeof SubmitCheckSchema>;

export const MyCheckSchema = z.object({
  type: CheckTypeSchema,
  status: CheckStatusSchema,
  documentNumber: z.string().nullable(),
  submittedAt: z.string().datetime(),
  reviewedAt: z.string().datetime().nullable(),
  /** Why it wasn't approved, so the teacher can upload a clearer copy. */
  rejectionReason: z.string().nullable(),
});
export type MyCheck = z.infer<typeof MyCheckSchema>;

export const MyVerificationSchema = z.object({
  checks: z.array(MyCheckSchema),
  badgeTier: BadgeTierSchema,
});
export type MyVerification = z.infer<typeof MyVerificationSchema>;

// ---- Review (ADMIN) ----

export const DecisionSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('APPROVE') }),
  z.object({ decision: z.literal('REJECT'), reason: z.string().trim().min(5, 'Say why, so they can fix it').max(500) }),
]);
export type Decision = z.infer<typeof DecisionSchema>;

export const ReviewQueueSchema = z.object({
  teacherChecks: z.array(z.object({
    id: z.string(),
    type: CheckTypeSchema,
    submittedAt: z.string().datetime(),
    teacher: z.object({ fullName: z.string(), slug: z.string() }),
  })),
  schools: z.array(z.object({
    id: z.string(),
    name: z.string(),
    lga: z.string(),
    cacNumber: z.string().nullable(),
    hasCacDocument: z.boolean(),
    requestedAt: z.string().datetime().nullable(),
  })),
});
export type ReviewQueue = z.infer<typeof ReviewQueueSchema>;

/** One teacher document to review. `documentUrl` is a 10-minute link and every opening is logged. */
export const CheckReviewSchema = z.object({
  id: z.string(),
  type: CheckTypeSchema,
  status: CheckStatusSchema,
  documentNumber: z.string().nullable(),
  documentUrl: z.string().nullable(),
  documentMime: z.string().nullable(),
  submittedAt: z.string().datetime(),
  teacher: z.object({ fullName: z.string(), slug: z.string(), photoUrl: z.string().nullable() }),
  /** The teacher's other checks, so the reviewer can confirm the name matches across documents. */
  otherChecks: z.array(z.object({ type: CheckTypeSchema, status: CheckStatusSchema })),
});
export type CheckReview = z.infer<typeof CheckReviewSchema>;

export const SchoolReviewSchema = z.object({
  id: z.string(),
  name: z.string(),
  addressLine: z.string(),
  lga: z.string(),
  cacNumber: z.string().nullable(),
  cacDocumentUrl: z.string().nullable(),
  verificationStatus: SchoolVerificationStatusSchema,
});
export type SchoolReview = z.infer<typeof SchoolReviewSchema>;

export const verificationRoutes = {
  mine: defineRoute({ method: 'GET', path: '/verification/me', response: MyVerificationSchema, auth: 'session' }),
  submit: defineRoute({ method: 'POST', path: '/verification/me/checks', body: SubmitCheckSchema, response: MyVerificationSchema, auth: 'session' }),

  queue: defineRoute({ method: 'GET', path: '/admin/verification/queue', response: ReviewQueueSchema, auth: 'session' }),
  check: defineRoute({ method: 'GET', path: '/admin/verification/checks/:checkId', response: CheckReviewSchema, auth: 'session' }),
  decideCheck: defineRoute({ method: 'POST', path: '/admin/verification/checks/:checkId/decision', body: DecisionSchema, response: z.object({ ok: z.literal(true) }), auth: 'session' }),
  school: defineRoute({ method: 'GET', path: '/admin/verification/schools/:schoolId', response: SchoolReviewSchema, auth: 'session' }),
  decideSchool: defineRoute({ method: 'POST', path: '/admin/verification/schools/:schoolId/decision', body: DecisionSchema, response: z.object({ ok: z.literal(true) }), auth: 'session' }),
};
