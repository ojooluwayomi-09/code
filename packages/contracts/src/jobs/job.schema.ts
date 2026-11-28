import { z } from 'zod';
import { KoboSchema, SalaryRangeSchema } from '../common/money';
import { CurriculumSchema, LocationSchema, SchoolLevelSchema, StateCodeSchema, SubjectCodeSchema } from '../reference/schemas';
import { SchoolVerificationStatusSchema } from '../schools/school.schema';

export const EmploymentTypeSchema = z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']);
export type EmploymentType = z.infer<typeof EmploymentTypeSchema>;
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: 'Full-time', PART_TIME: 'Part-time', CONTRACT: 'Contract / term',
};

/**
 * DRAFT → OPEN ⇄ PAUSED → CLOSED / FILLED. Allowed moves live in packages/domain/src/job-lifecycle.
 * Only OPEN jobs are listed publicly and accept applications.
 */
export const JobStatusSchema = z.enum(['DRAFT', 'OPEN', 'PAUSED', 'CLOSED', 'FILLED']);
export type JobStatus = z.infer<typeof JobStatusSchema>;

/** Calendar date in WAT, e.g. 2027-01-06. */
export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-06');

const text = (min: number, max: number, msg: string) => z.string().trim().min(min, msg).max(max);

/** What the posting wizard sends (create and edit). Salary is monthly. */
export const SaveJobSchema = z.object({
  title: text(4, 120, 'Give the job a title, e.g. “SSS Mathematics Teacher”'),
  subjectCode: SubjectCodeSchema,
  levels: z.array(SchoolLevelSchema).min(1, 'Pick at least one level'),
  curricula: z.array(CurriculumSchema).min(1, 'Pick at least one curriculum'),
  employmentType: EmploymentTypeSchema,
  salary: SalaryRangeSchema.refine((r) => r.minKobo > 0, { message: 'Enter the monthly salary', path: ['minKobo'] }),
  description: text(40, 4000, 'Describe the role in at least a few sentences (40+ characters)'),
  requirements: z.string().trim().max(2000).optional(),
  minYearsExperience: z.number().int().min(0).max(40).optional(),
  /** Defaults to the school's location; can differ for multi-campus schools. */
  location: LocationSchema,
  startDate: IsoDateSchema.optional(),
  closesAt: IsoDateSchema.optional(),
});
export type SaveJobRequest = z.input<typeof SaveJobSchema>;
export type SaveJob = z.output<typeof SaveJobSchema>;

export const ChangeJobStatusSchema = z.object({ status: JobStatusSchema.exclude(['DRAFT']) });
export type ChangeJobStatus = z.infer<typeof ChangeJobStatusSchema>;

/** The school team's view of a job. */
export const JobSchema = SaveJobSchema.extend({
  id: z.string(),
  schoolId: z.string(),
  slug: z.string(),
  status: JobStatusSchema,
  postedAt: z.string().datetime().nullable(),
  /** Hidden by the Ready 2 Teach team after a report: not on the board, and no new applications. */
  hiddenByModeration: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Job = z.infer<typeof JobSchema>;

/** Who is hiring, as shown on public job pages. */
export const JobSchoolSchema = z.object({
  name: z.string(),
  slug: z.string(),
  verified: z.boolean(),
  verificationStatus: SchoolVerificationStatusSchema,
});

/** What anyone (and Google) sees. The school's street address is never shown, only the LGA. */
export const PublicJobSchema = z.object({
  slug: z.string(),
  title: z.string(),
  subjectCode: SubjectCodeSchema,
  levels: z.array(SchoolLevelSchema),
  curricula: z.array(CurriculumSchema),
  employmentType: EmploymentTypeSchema,
  salary: z.object({ minKobo: KoboSchema, maxKobo: KoboSchema }),
  description: z.string(),
  requirements: z.string().nullable(),
  minYearsExperience: z.number().int().nullable(),
  area: z.object({ stateCode: StateCodeSchema, lga: z.string() }),
  startDate: IsoDateSchema.nullable(),
  closesAt: IsoDateSchema.nullable(),
  postedAt: z.string().datetime(),
  /** False once the job is paused, closed, filled or past its closing date. */
  acceptingApplications: z.boolean(),
  school: JobSchoolSchema,
});
export type PublicJob = z.infer<typeof PublicJobSchema>;

/** Filters for the public jobs board. */
export const PublicJobsQuerySchema = z.object({
  subjectCode: SubjectCodeSchema.optional(),
  level: SchoolLevelSchema.optional(),
  lga: z.string().max(60).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type PublicJobsQuery = z.infer<typeof PublicJobsQuerySchema>;

// ---- Salary guidance ----

export const SalaryBenchmarkQuerySchema = z.object({
  subjectCode: SubjectCodeSchema,
  level: SchoolLevelSchema,
  stateCode: StateCodeSchema,
});
export type SalaryBenchmarkQuery = z.infer<typeof SalaryBenchmarkQuerySchema>;

/**
 * Typical monthly pay. `source` tells the UI how to word it:
 * ESTIMATE = our starting estimate; PLATFORM = from real jobs posted on Ready 2 Teach.
 */
export const SalaryBenchmarkSchema = z.object({
  p25Kobo: KoboSchema,
  p50Kobo: KoboSchema,
  p75Kobo: KoboSchema,
  source: z.enum(['ESTIMATE', 'PLATFORM']),
  sampleSize: z.number().int().nonnegative(),
});
export type SalaryBenchmark = z.infer<typeof SalaryBenchmarkSchema>;
