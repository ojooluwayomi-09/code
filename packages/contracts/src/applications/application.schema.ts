import { z } from 'zod';
import { KoboSchema } from '../common/money';
import { StateCodeSchema } from '../reference/schemas';
import { BadgeTierSchema, TeacherProfileSchema } from '../teachers/profile.schema';
import { ApplicationStatus } from './application-status';

export const ApplicationStatusSchema = z.enum(Object.values(ApplicationStatus) as [ApplicationStatus, ...ApplicationStatus[]]);

/** Why the system moved an application (shown to the teacher). */
export const SystemReasonSchema = z.enum(['JOB_CLOSED', 'JOB_FILLED']);
export type SystemReason = z.infer<typeof SystemReasonSchema>;

export const TimelineEntrySchema = z.object({
  status: ApplicationStatusSchema,
  at: z.string().datetime(),
  by: z.enum(['TEACHER', 'SCHOOL', 'SYSTEM']),
  reason: SystemReasonSchema.nullable(),
});
export type TimelineEntry = z.infer<typeof TimelineEntrySchema>;

// ---- Requests ----

export const ApplyToJobSchema = z.object({
  jobSlug: z.string().min(1).max(120),
  coverNote: z.string().trim().max(1000).optional(),
});
export type ApplyToJob = z.infer<typeof ApplyToJobSchema>;

/** One endpoint for every move; the API works out whether the caller acts as TEACHER or SCHOOL. */
export const TransitionApplicationSchema = z.object({ to: ApplicationStatusSchema });
export type TransitionApplication = z.infer<typeof TransitionApplicationSchema>;

export const AddApplicationNoteSchema = z.object({ body: z.string().trim().min(1, 'Write a note').max(2000) });
export type AddApplicationNote = z.infer<typeof AddApplicationNoteSchema>;

// ---- Teacher's tracker ----

export const TeacherApplicationSchema = z.object({
  id: z.string(),
  status: ApplicationStatusSchema,
  coverNote: z.string().nullable(),
  appliedAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  job: z.object({
    slug: z.string(),
    title: z.string(),
    schoolName: z.string(),
    lga: z.string(),
    salary: z.object({ minKobo: KoboSchema, maxKobo: KoboSchema }),
  }),
  timeline: z.array(TimelineEntrySchema),
  /** Moves the teacher can make now (e.g. WITHDRAWN, or HIRED to accept an offer). */
  nextActions: z.array(ApplicationStatusSchema),
});
export type TeacherApplication = z.infer<typeof TeacherApplicationSchema>;

// ---- School's pipeline ----

/** A candidate in a job's list: enough to scan quickly, nothing private. */
export const CandidateSummarySchema = z.object({
  id: z.string(),
  status: ApplicationStatusSchema,
  appliedAt: z.string().datetime(),
  coverNote: z.string().nullable(),
  noteCount: z.number().int(),
  teacher: z.object({
    slug: z.string(),
    fullName: z.string(),
    headline: z.string().nullable(),
    photoUrl: z.string().nullable(),
    badgeTier: BadgeTierSchema,
    strengthPercent: z.number().int(),
    yearsExperience: z.number().int().nullable(),
    area: z.object({ stateCode: StateCodeSchema, lga: z.string() }).nullable(),
  }),
});
export type CandidateSummary = z.infer<typeof CandidateSummarySchema>;

export const ApplicationNoteSchema = z.object({
  id: z.string(),
  body: z.string(),
  createdAt: z.string().datetime(),
  /** Written by the person viewing. Team member names arrive with team invites. */
  mine: z.boolean(),
});
export type ApplicationNote = z.infer<typeof ApplicationNoteSchema>;

/**
 * One candidate in full, for the school. Includes what a teacher shares with schools they
 * apply to (pay, commute, availability, portfolio). The phone number appears from INTERVIEW.
 */
export const CandidateDetailSchema = z.object({
  id: z.string(),
  status: ApplicationStatusSchema,
  appliedAt: z.string().datetime(),
  coverNote: z.string().nullable(),
  job: z.object({ id: z.string(), slug: z.string(), title: z.string() }),
  teacher: TeacherProfileSchema,
  contactPhone: z.string().nullable(),
  timeline: z.array(TimelineEntrySchema),
  notes: z.array(ApplicationNoteSchema),
  nextActions: z.array(ApplicationStatusSchema),
});
export type CandidateDetail = z.infer<typeof CandidateDetailSchema>;

export const ApplicationCountsSchema = z.object({
  /** Per job ID: all applications, and those not yet looked at. */
  counts: z.record(z.string(), z.object({ total: z.number().int(), unseen: z.number().int() })),
});
export type ApplicationCounts = z.infer<typeof ApplicationCountsSchema>;
