import { z } from 'zod';
import { NigerianPhoneSchema } from '../common/phone';
import { CurriculumSchema, LocationSchema, SchoolLevelSchema } from '../reference/schemas';

export const SchoolMemberRoleSchema = z.enum(['OWNER', 'ADMIN', 'RECRUITER']);
export type SchoolMemberRole = z.infer<typeof SchoolMemberRoleSchema>;

export const SchoolVerificationStatusSchema = z.enum(['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED']);
export type SchoolVerificationStatus = z.infer<typeof SchoolVerificationStatusSchema>;

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const SaveSchoolSchema = z.object({
  name: z.string().trim().min(2, 'Enter the school name').max(120),
  location: LocationSchema,
  addressLine: z.string().trim().min(5, 'Enter the street address').max(200),
  curricula: z.array(CurriculumSchema).min(1, 'Pick at least one curriculum'),
  levels: z.array(SchoolLevelSchema).min(1, 'Pick at least one level'),
  phone: NigerianPhoneSchema.optional(),
  email: z.string().trim().email('Enter a valid email').optional(),
  website: z.string().trim().url('Enter a full link, e.g. https://…').optional(),
  description: optionalText(1500),
});
export type SaveSchoolRequest = z.input<typeof SaveSchoolSchema>;
export type SaveSchool = z.output<typeof SaveSchoolSchema>;

/** CAC registration number, e.g. RC123456, BN 1234567 or IT 12345. */
export const RequestSchoolVerificationSchema = z.object({
  cacNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(RC|BN|IT)\s?\d{4,8}$/, 'Enter the CAC number, e.g. RC123456'),
  /** Optional upload of the CAC certificate (a completed SCHOOL_DOCUMENT upload). Speeds up review. */
  cacDocumentAssetId: z.string().uuid().optional(),
});
export type RequestSchoolVerification = z.infer<typeof RequestSchoolVerificationSchema>;

export const SchoolSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  location: LocationSchema,
  addressLine: z.string(),
  curricula: z.array(CurriculumSchema),
  levels: z.array(SchoolLevelSchema),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  website: z.string().nullable(),
  description: z.string().nullable(),
  verificationStatus: SchoolVerificationStatusSchema,
  cacNumber: z.string().nullable(),
  hasCacDocument: z.boolean(),
  /** Why verification was not approved (shown to the school so they can fix it). */
  verificationNote: z.string().nullable(),
  /** The signed-in user's role in this school. */
  myRole: SchoolMemberRoleSchema,
  createdAt: z.string().datetime(),
});
export type School = z.infer<typeof SchoolSchema>;
