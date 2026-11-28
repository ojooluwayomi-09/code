import type { SchoolMemberRole } from '@r2t/contracts';

/** Who in a school may see and move candidates (PROJECT_STRUCTURE.md, R8). */
export const APPLICATION_PERMISSIONS = {
  manage: ['OWNER', 'ADMIN', 'RECRUITER'],
} as const satisfies Record<string, readonly SchoolMemberRole[]>;
