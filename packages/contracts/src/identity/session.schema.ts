import { z } from 'zod';
import { Role } from './roles';

export const RoleSchema = z.enum([Role.TEACHER, Role.SCHOOL_MEMBER, Role.BUYER, Role.ADMIN]);

export const SessionUserSchema = z.object({
  id: z.string(),
  email: z.string().email().nullable(),
  emailVerified: z.boolean(),
  /** Only ever set once confirmed by SMS code. */
  phone: z.string().nullable(),
  phoneVerified: z.boolean(),
  hasPassword: z.boolean(),
  hasGoogle: z.boolean(),
  roles: z.array(RoleSchema),
  needsTermsConsent: z.boolean(),
  createdAt: z.string().datetime(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

/** Applying for jobs and publishing jobs need both (decision 17). */
export const isFullyVerified = (u: Pick<SessionUser, 'emailVerified' | 'phoneVerified'>): boolean => u.emailVerified && u.phoneVerified;

export const AuthResponseSchema = z.object({
  user: SessionUserSchema,
  isNewUser: z.boolean(),
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const ChooseRolesRequestSchema = z.object({
  roles: z.array(z.enum([Role.TEACHER, Role.SCHOOL_MEMBER, Role.BUYER])).min(1),
});
export type ChooseRolesRequest = z.infer<typeof ChooseRolesRequestSchema>;
