import type { JobStatus } from '@r2t/contracts';

/**
 * Every legal move for a job posting.
 * FILLED is final. CLOSED can be reopened (e.g. the hire fell through).
 */
const MOVES: Record<JobStatus, readonly JobStatus[]> = {
  DRAFT: ['OPEN', 'CLOSED'],
  OPEN: ['PAUSED', 'CLOSED', 'FILLED'],
  PAUSED: ['OPEN', 'CLOSED', 'FILLED'],
  CLOSED: ['OPEN'],
  FILLED: [],
};

export const canMoveJob = (from: JobStatus, to: JobStatus): boolean => MOVES[from].includes(to);

export const nextJobStatuses = (from: JobStatus): readonly JobStatus[] => MOVES[from];

/** Statuses where the job has been published at least once (it counts toward salary data). */
export const PUBLISHED_JOB_STATUSES: readonly JobStatus[] = ['OPEN', 'PAUSED', 'CLOSED', 'FILLED'];

/**
 * Can teachers apply right now? Only OPEN jobs, and not after the closing date.
 * `today` and `closesAt` are WAT calendar dates (YYYY-MM-DD), so plain string comparison works.
 */
export function isAcceptingApplications(status: JobStatus, closesAt: string | null, today: string): boolean {
  return status === 'OPEN' && (closesAt === null || closesAt >= today);
}
