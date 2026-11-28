import { z } from 'zod';
import { CandidateSummarySchema } from '../applications/application.schema';
import { PublicJobSchema } from '../jobs/job.schema';

/** Why something matched. The UI shows these as chips, e.g. "Teaches Mathematics • 6 yrs • 4 km away". */
export const MatchReasonSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('SUBJECT'), subjectCode: z.string() }),
  z.object({ kind: z.literal('EXPERIENCE'), years: z.number().int() }),
  /** Rounded to whole km; 0 means the same LGA. Never an address. */
  z.object({ kind: z.literal('DISTANCE'), km: z.number().int() }),
  z.object({ kind: z.literal('BUDGET_FIT') }),
  z.object({ kind: z.literal('CURRICULUM'), curriculum: z.string() }),
  z.object({ kind: z.literal('VERIFIED') }),
]);
export type MatchReason = z.infer<typeof MatchReasonSchema>;

export const JobMatchSchema = z.object({
  job: PublicJobSchema,
  score: z.number().int().min(0).max(100),
  reasons: z.array(MatchReasonSchema),
});
export type JobMatch = z.infer<typeof JobMatchSchema>;

export const JobsForMeSchema = z.object({
  items: z.array(JobMatchSchema),
  /** Set when the teacher's profile is missing something matching needs (subjects or LGA). */
  missing: z.array(z.enum(['PROFILE', 'SUBJECTS', 'LOCATION'])),
});
export type JobsForMe = z.infer<typeof JobsForMeSchema>;

export const SuggestedTeacherSchema = z.object({
  teacher: CandidateSummarySchema.shape.teacher,
  score: z.number().int().min(0).max(100),
  reasons: z.array(MatchReasonSchema),
});
export type SuggestedTeacher = z.infer<typeof SuggestedTeacherSchema>;
