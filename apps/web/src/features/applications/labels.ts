import { APPLICATION_STATUS_LABELS, type ApplicationStatus, type SystemReason } from '@r2t/contracts';

type Tone = 'neutral' | 'brand' | 'accent' | 'success' | 'warning' | 'danger';

export const STATUS_TONE: Record<ApplicationStatus, Tone> = {
  APPLIED: 'neutral', VIEWED: 'neutral', SHORTLISTED: 'accent', INTERVIEW: 'accent', OFFER: 'brand', HIRED: 'success', REJECTED: 'neutral', WITHDRAWN: 'neutral',
};

export const statusLabel = (s: ApplicationStatus) => APPLICATION_STATUS_LABELS[s];

/** What the button says for each move, by who is making it. */
export const SCHOOL_ACTION: Partial<Record<ApplicationStatus, string>> = {
  SHORTLISTED: 'Shortlist', INTERVIEW: 'Invite to interview', OFFER: 'Make an offer', HIRED: 'Mark as hired', REJECTED: 'Decline',
};
export const TEACHER_ACTION: Partial<Record<ApplicationStatus, string>> = {
  HIRED: 'Accept offer', WITHDRAWN: 'Withdraw',
};

/** Moves that deserve a "are you sure?" because they can't be undone. */
export const CONFIRM: Partial<Record<ApplicationStatus, string>> = {
  REJECTED: "Decline this candidate? They'll see \"Not selected\". This can't be undone.",
  WITHDRAWN: "Withdraw your application? The school won't be able to consider you for this job. This can't be undone.",
  HIRED: 'Confirm the hire? This is final.',
};

export const REASON_TEXT: Record<SystemReason, string> = {
  JOB_CLOSED: 'The school closed this job.',
  JOB_FILLED: 'The school filled this position.',
};
