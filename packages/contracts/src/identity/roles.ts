/** A user can hold several roles (e.g. a teacher who also buys a gig). */
export const Role = {
  TEACHER: 'TEACHER',
  SCHOOL_MEMBER: 'SCHOOL_MEMBER',
  BUYER: 'BUYER',
  ADMIN: 'ADMIN',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/** Roles a person may pick for themselves during sign-up (ADMIN is granted by ops only). */
export const SELF_SELECTABLE_ROLES = [Role.TEACHER, Role.SCHOOL_MEMBER, Role.BUYER] as const;
