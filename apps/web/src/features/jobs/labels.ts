import type { JobStatus } from '@r2t/contracts';

export const JOB_STATUS: Record<JobStatus, { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'brand' }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  OPEN: { label: 'Open', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
  FILLED: { label: 'Filled', tone: 'brand' },
};

/** Button wording for each move a school can make. */
export const STATUS_ACTIONS: Record<Exclude<JobStatus, 'DRAFT'>, string> = {
  OPEN: 'Publish',
  PAUSED: 'Pause',
  CLOSED: 'Close',
  FILLED: 'Mark as filled',
};
