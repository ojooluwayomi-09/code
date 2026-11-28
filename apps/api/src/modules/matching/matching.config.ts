import type { SchoolMemberRole } from '@r2t/contracts';

export const MATCHING_CONFIG = {
  /** How many results each list returns. */
  maxResults: 20,
  /** At most this many teachers are alerted about one new job (best matches first). */
  newJobAlertLimit: 50,
  /** Who in a school may see suggested teachers. */
  schoolRoles: ['OWNER', 'ADMIN', 'RECRUITER'] as readonly SchoolMemberRole[],
} as const;
