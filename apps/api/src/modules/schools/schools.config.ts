import type { SchoolMemberRole } from '@r2t/contracts';

/** Who may do what inside a school (PROJECT_STRUCTURE.md, R8). */
export const SCHOOL_PERMISSIONS = {
  editProfile: ['OWNER', 'ADMIN'],
  requestVerification: ['OWNER', 'ADMIN'],
} as const satisfies Record<string, readonly SchoolMemberRole[]>;
