import { z } from 'zod';
import { defineRoute } from '../common/route';

/** What can be reported. Schools are reported through their jobs (there's no public school page). */
export const ReportTargetTypeSchema = z.enum(['TEACHER', 'JOB', 'MESSAGE']);
export type ReportTargetType = z.infer<typeof ReportTargetTypeSchema>;

export const ReportReasonSchema = z.enum(['FAKE', 'SCAM', 'HARASSMENT', 'INAPPROPRIATE', 'MISLEADING', 'SPAM', 'OTHER']);
export type ReportReason = z.infer<typeof ReportReasonSchema>;

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  FAKE: 'Fake, or pretending to be someone else',
  SCAM: 'Scam, or asking for money',
  HARASSMENT: 'Harassment or threats',
  INAPPROPRIATE: 'Offensive or inappropriate',
  MISLEADING: 'False or misleading details',
  SPAM: 'Spam',
  OTHER: 'Something else',
};

export const REPORT_DETAILS_MAX = 1000;

export const CreateReportSchema = z
  .object({
    targetType: ReportTargetTypeSchema,
    /** The profile or job link name (slug), or the message ID. */
    target: z.string().trim().min(1).max(200),
    reason: ReportReasonSchema,
    details: z.string().trim().max(REPORT_DETAILS_MAX, 'Keep it under 1,000 characters').optional(),
  })
  .refine((r) => r.reason !== 'OTHER' || (r.details?.length ?? 0) >= 10, { path: ['details'], message: 'Tell us what happened (at least 10 characters)' });
export type CreateReport = z.infer<typeof CreateReportSchema>;

export const ReportPrioritySchema = z.enum(['HIGH', 'NORMAL']);
export type ReportPriority = z.infer<typeof ReportPrioritySchema>;

export const ReportStatusSchema = z.enum(['OPEN', 'DISMISSED', 'ACTIONED']);
export type ReportStatus = z.infer<typeof ReportStatusSchema>;

/** Everything reported about one thing, as one row in the review queue. */
export const ReportCaseSummarySchema = z.object({
  targetType: ReportTargetTypeSchema,
  targetId: z.string(),
  /** Teacher's name, job title (and school), or the start of the message, as it was when first reported. */
  label: z.string(),
  openReports: z.number().int(),
  reasons: z.array(ReportReasonSchema),
  priority: ReportPrioritySchema,
  firstReportedAt: z.string().datetime(),
  lastReportedAt: z.string().datetime(),
});
export type ReportCaseSummary = z.infer<typeof ReportCaseSummarySchema>;

export const ReportQueueSchema = z.object({ items: z.array(ReportCaseSummarySchema) });
export type ReportQueue = z.infer<typeof ReportQueueSchema>;

/** Everything recorded in a case's history. AUTO_HIDE is done by the system, never chosen by a reviewer. */
export const ModerationActionTypeSchema = z.enum(['DISMISS', 'HIDE', 'SUSPEND', 'RESTORE', 'REINSTATE', 'AUTO_HIDE']);
export type ModerationActionType = z.infer<typeof ModerationActionTypeSchema>;

/** What a reviewer can choose. */
export const DecisionActionSchema = z.enum(['DISMISS', 'HIDE', 'SUSPEND', 'RESTORE', 'REINSTATE']);
export type DecisionAction = z.infer<typeof DecisionActionSchema>;

export const MODERATION_ACTION_LABELS: Record<ModerationActionType, string> = {
  DISMISS: 'Dismissed: nothing wrong',
  HIDE: 'Hidden',
  SUSPEND: 'Hidden and account suspended',
  RESTORE: 'Shown again',
  REINSTATE: 'Account reinstated',
  AUTO_HIDE: 'Hidden automatically after several reports',
};

export const ReportCaseSchema = z.object({
  targetType: ReportTargetTypeSchema,
  targetId: z.string(),
  label: z.string(),
  /** Public page for a teacher or job, if there is one. */
  link: z.string().nullable(),
  /** The full reported message, as sent. */
  content: z.string().nullable(),
  priority: ReportPrioritySchema,
  reports: z.array(z.object({
    id: z.string(),
    reason: ReportReasonSchema,
    details: z.string().nullable(),
    status: ReportStatusSchema,
    /** Who reported it (shown so reviewers can spot misuse of reports). */
    reporterId: z.string(),
    at: z.string().datetime(),
  })),
  history: z.array(z.object({
    action: ModerationActionTypeSchema,
    note: z.string(),
    at: z.string().datetime(),
    /** Done by the system (auto-hide), not a reviewer. */
    automatic: z.boolean(),
    /** Accounts suspended or reinstated by this action. */
    accounts: z.number().int(),
  })),
  /** Where things stand now. */
  state: z.object({
    /** The profile, job or message is hidden. */
    hidden: z.boolean(),
    /** Accounts suspended because of this case and still suspended. */
    suspendedAccounts: z.number().int(),
  }),
  /** Decisions that make sense right now (the screen shows only these). */
  allowedActions: z.array(DecisionActionSchema),
});
export type ReportCase = z.infer<typeof ReportCaseSchema>;

export const ModerationDecisionSchema = z.object({
  action: DecisionActionSchema,
  /** Kept in the case history. Never shown to the person reported or the reporters. */
  note: z.string().trim().min(3, 'Add a short note for the record').max(500),
});
export type ModerationDecision = z.infer<typeof ModerationDecisionSchema>;

export const moderationRoutes = {
  /** Anyone signed in can report a teacher profile, a job, or a message sent to them. */
  report: defineRoute({ method: 'POST', path: '/reports', body: CreateReportSchema, response: z.object({ received: z.literal(true) }), auth: 'session' }),
  queue: defineRoute({ method: 'GET', path: '/admin/reports', response: ReportQueueSchema, auth: 'session' }),
  getCase: defineRoute({ method: 'GET', path: '/admin/reports/:targetType/:targetId', response: ReportCaseSchema, auth: 'session' }),
  decide: defineRoute({ method: 'POST', path: '/admin/reports/:targetType/:targetId/decision', body: ModerationDecisionSchema, response: ReportCaseSchema, auth: 'session' }),
};
