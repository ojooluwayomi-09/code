import type { SchoolMemberRole } from '@r2t/contracts';

/** Who in a school may post and manage jobs (PROJECT_STRUCTURE.md, R8). Recruiters can, by design. */
export const JOB_PERMISSIONS = {
  manage: ['OWNER', 'ADMIN', 'RECRUITER'],
} as const satisfies Record<string, readonly SchoolMemberRole[]>;

export const JOBS_CONFIG = {
  /** Only jobs posted within this window feed the platform salary data. */
  salaryLookbackDays: 365,
} as const;
