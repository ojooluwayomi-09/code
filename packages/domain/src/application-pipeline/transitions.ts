import type { ApplicationStatus } from '@r2t/contracts';

/** Who makes a move. SYSTEM = automatic (e.g. the job closed). */
export type PipelineActor = 'SCHOOL' | 'TEACHER' | 'SYSTEM';
type Actor = PipelineActor;

/**
 * Every legal move in the hiring pipeline, and who may make it.
 * To add a stage: add it to ApplicationStatus in contracts, then add its moves here.
 */
const TRANSITIONS: Record<ApplicationStatus, Partial<Record<ApplicationStatus, readonly Actor[]>>> = {
  APPLIED: { VIEWED: ['SYSTEM', 'SCHOOL'], SHORTLISTED: ['SCHOOL'], REJECTED: ['SCHOOL', 'SYSTEM'], WITHDRAWN: ['TEACHER'] },
  VIEWED: { SHORTLISTED: ['SCHOOL'], REJECTED: ['SCHOOL', 'SYSTEM'], WITHDRAWN: ['TEACHER'] },
  SHORTLISTED: { INTERVIEW: ['SCHOOL'], REJECTED: ['SCHOOL', 'SYSTEM'], WITHDRAWN: ['TEACHER'] },
  INTERVIEW: { OFFER: ['SCHOOL'], REJECTED: ['SCHOOL', 'SYSTEM'], WITHDRAWN: ['TEACHER'] },
  OFFER: { HIRED: ['TEACHER', 'SCHOOL'], REJECTED: ['SCHOOL', 'SYSTEM'], WITHDRAWN: ['TEACHER'] },
  HIRED: {},
  REJECTED: {},
  WITHDRAWN: {},
};

export type TransitionCheck =
  | { ok: true }
  | { ok: false; reason: 'NOT_A_LEGAL_MOVE' | 'ACTOR_NOT_ALLOWED' };

export function checkTransition(from: ApplicationStatus, to: ApplicationStatus, actor: Actor): TransitionCheck {
  const allowedActors = TRANSITIONS[from][to];
  if (!allowedActors) return { ok: false, reason: 'NOT_A_LEGAL_MOVE' };
  if (!allowedActors.includes(actor)) return { ok: false, reason: 'ACTOR_NOT_ALLOWED' };
  return { ok: true };
}

export function nextStatuses(from: ApplicationStatus, actor: Actor): ApplicationStatus[] {
  return (Object.entries(TRANSITIONS[from]) as [ApplicationStatus, readonly Actor[]][])
    .filter(([, actors]) => actors.includes(actor))
    .map(([status]) => status);
}

export const isTerminal = (status: ApplicationStatus): boolean =>
  Object.keys(TRANSITIONS[status]).length === 0;

/** Contact details (phone/email) unlock from this stage onward: shown to the school, and in chat later. */
export const CONTACT_UNLOCK_STAGES: readonly ApplicationStatus[] = ['INTERVIEW', 'OFFER', 'HIRED'];

export const canSeeContact = (status: ApplicationStatus): boolean => CONTACT_UNLOCK_STAGES.includes(status);
