import { z } from 'zod';
import { SalaryRangeSchema } from '../common/money';
import { CurriculumSchema, EducationLevelSchema, LocationSchema, SchoolLevelSchema, StateCodeSchema, SubjectCodeSchema } from '../reference/schemas';

export const BadgeTierSchema = z.enum(['NEW', 'VERIFIED', 'TOP_RATED']);
export type BadgeTier = z.infer<typeof BadgeTierSchema>;

export const TeacherSubjectSchema = z.object({
  subjectCode: SubjectCodeSchema,
  levels: z.array(SchoolLevelSchema).min(1, 'Pick at least one level'),
  yearsExperience: z.number().int().min(0).max(50).optional(),
});
export type TeacherSubject = z.infer<typeof TeacherSubjectSchema>;

/** One weekly time window, in minutes from midnight (WAT). weekday: 0 = Sunday … 6 = Saturday. */
export const AvailabilitySlotSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    startMin: z.number().int().min(0).max(1439),
    endMin: z.number().int().min(1).max(1440),
  })
  .refine((s) => s.endMin > s.startMin, { message: 'End must be after start', path: ['endMin'] });
export type AvailabilitySlot = z.infer<typeof AvailabilitySlotSchema>;

/** Video intro as a link (YouTube or Vimeo). Uploaded videos arrive with the uploads slice. */
export const VideoEmbedUrlSchema = z
  .string()
  .url()
  .refine((u) => /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//.test(u), 'Use a YouTube or Vimeo link');

/** Everything a teacher can edit. Sent whole on save (PUT). */
export const SaveTeacherProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name').max(80),
  headline: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(1500).optional(),
  educationLevel: EducationLevelSchema.optional(),
  yearsExperience: z.number().int().min(0).max(50).optional(),
  location: LocationSchema.optional(),
  maxCommuteKm: z.number().int().min(1).max(100).optional(),
  salary: SalaryRangeSchema.optional(),
  subjects: z.array(TeacherSubjectSchema).max(10).default([]),
  curricula: z.array(CurriculumSchema).default([]),
  availability: z.array(AvailabilitySlotSchema).max(28).default([]),
  videoEmbedUrl: VideoEmbedUrlSchema.optional(),
  /** Listed on Google and visible to everyone (decision 7). Teachers can switch it off. */
  isPublic: z.boolean().default(true),
});
export type SaveTeacherProfileRequest = z.input<typeof SaveTeacherProfileSchema>;
export type SaveTeacherProfile = z.output<typeof SaveTeacherProfileSchema>;

export const ProfileStrengthSchema = z.object({
  percent: z.number().int().min(0).max(100),
  nextAction: z.object({ key: z.string(), prompt: z.string(), points: z.number() }).nullable(),
});

export const PortfolioItemTypeSchema = z.enum(['LESSON_PLAN', 'RESULTS', 'CERTIFICATE', 'OTHER']);
export type PortfolioItemType = z.infer<typeof PortfolioItemTypeSchema>;

/** A file in the teacher's portfolio. Private: shown to the teacher (and, from Phase 2, schools they apply to). */
export const PortfolioItemSchema = z.object({
  id: z.string(),
  type: PortfolioItemTypeSchema,
  title: z.string(),
  url: z.string(),
  mime: z.string(),
});
export type PortfolioItem = z.infer<typeof PortfolioItemSchema>;

export const AddPortfolioItemSchema = z.object({
  type: PortfolioItemTypeSchema,
  title: z.string().trim().min(2, 'Give it a short title').max(100),
  assetId: z.string().uuid(),
});
export type AddPortfolioItem = z.infer<typeof AddPortfolioItemSchema>;

/** Attach an uploaded file (or null to remove it). */
export const SetAssetSchema = z.object({ assetId: z.string().uuid().nullable() });
export type SetAsset = z.infer<typeof SetAssetSchema>;

export const MAX_PORTFOLIO_ITEMS = 10;

/** The owner's view of their profile. */
export const TeacherProfileSchema = SaveTeacherProfileSchema.extend({
  slug: z.string(),
  photoUrl: z.string().nullable(),
  /** Uploaded video file (takes priority over videoEmbedUrl on the public page). */
  videoUrl: z.string().nullable(),
  portfolio: z.array(PortfolioItemSchema),
  badgeTier: BadgeTierSchema,
  strength: ProfileStrengthSchema,
  /** Hidden from public pages and matching by the Ready 2 Teach team after a report. */
  hiddenByModeration: z.boolean(),
  updatedAt: z.string().datetime(),
});
export type TeacherProfile = z.infer<typeof TeacherProfileSchema>;

/**
 * What anyone (and Google) can see. Never includes exact location, phone, salary,
 * commute distance, availability or documents.
 */
export const PublicTeacherProfileSchema = z.object({
  slug: z.string(),
  fullName: z.string(),
  headline: z.string().nullable(),
  bio: z.string().nullable(),
  educationLevel: EducationLevelSchema.nullable(),
  yearsExperience: z.number().int().nullable(),
  area: z.object({ stateCode: StateCodeSchema, lga: z.string() }).nullable(),
  subjects: z.array(TeacherSubjectSchema),
  curricula: z.array(CurriculumSchema),
  photoUrl: z.string().nullable(),
  videoUrl: z.string().nullable(),
  videoEmbedUrl: z.string().nullable(),
  badgeTier: BadgeTierSchema,
});
export type PublicTeacherProfile = z.infer<typeof PublicTeacherProfileSchema>;
