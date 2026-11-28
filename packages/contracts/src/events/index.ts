/**
 * Domain event payloads. Changing a payload is a contract change:
 * add fields freely; to remove/rename, publish a new versioned event alongside the old one.
 */
import type { Role } from '../identity/roles';
import type { ApplicationStatus } from '../applications/application-status';
import type { JobStatus } from '../jobs/job.schema';

export interface DomainEvent<TName extends string, TPayload> {
  name: TName;
  version: number;
  occurredAt: string;
  payload: TPayload;
  /** Set on delivery: the outbox row ID. Same ID = same event delivered again (use it to stay idempotent). */
  id?: string;
}

export type UserRegisteredV1 = DomainEvent<'identity.user_registered', { userId: string; email: string; method: 'PASSWORD' | 'GOOGLE' }>;

export type UserRolesChangedV1 = DomainEvent<'identity.user_roles_changed', { userId: string; roles: Role[] }>;

/** actorUserId is null for automatic moves (e.g. the job closed). */
export type ApplicationStatusChangedV1 = DomainEvent<
  'applications.status_changed',
  { applicationId: string; jobId: string; teacherId: string; schoolId: string; from: ApplicationStatus; to: ApplicationStatus; actorUserId: string | null }
>;

export type ApplicationSubmittedV1 = DomainEvent<
  'applications.submitted',
  { applicationId: string; jobId: string; teacherId: string; schoolId: string }
>;

export type TeacherProfileSavedV1 = DomainEvent<'teachers.profile_saved', { userId: string; slug: string; strengthPercent: number; isPublic: boolean }>;

export type SchoolCreatedV1 = DomainEvent<'schools.school_created', { schoolId: string; ownerUserId: string }>;

export type SchoolVerificationRequestedV1 = DomainEvent<'schools.verification_requested', { schoolId: string; cacNumber: string }>;

export type JobStatusChangedV1 = DomainEvent<
  'jobs.status_changed',
  { jobId: string; schoolId: string; from: JobStatus; to: JobStatus; actorUserId: string }
>;

/** All of a teacher's currently VERIFIED check types, after any review decision. Teachers recompute the badge from it. */
export type TeacherChecksChangedV1 = DomainEvent<
  'verification.teacher_checks_changed',
  { teacherId: string; verifiedTypes: ('ID_DOCUMENT' | 'DEGREE' | 'TRCN')[]; decided: { type: 'ID_DOCUMENT' | 'DEGREE' | 'TRCN'; decision: 'APPROVE' | 'REJECT' } }
>;

export type SchoolVerificationDecidedV1 = DomainEvent<
  'schools.verification_decided',
  { schoolId: string; decision: 'APPROVE' | 'REJECT'; reason: string | null }
>;

/** Someone has had an unread message for 10+ minutes (one reminder per batch). */
export type UnreadMessageReminderV1 = DomainEvent<
  'messaging.unread_reminder',
  { conversationId: string; applicationId: string; jobId: string; schoolId: string; teacherId: string; recipientSide: 'TEACHER' | 'SCHOOL' }
>;

type InterviewRef = { interviewId: string; applicationId: string; jobId: string; schoolId: string; teacherId: string };
export type InterviewProposedV1 = DomainEvent<'scheduling.interview_proposed', InterviewRef>;
export type InterviewBookedV1 = DomainEvent<'scheduling.interview_booked', InterviewRef & { startsAt: string }>;
export type InterviewCancelledV1 = DomainEvent<'scheduling.interview_cancelled', InterviewRef & { by: 'TEACHER' | 'SCHOOL'; startsAt: string | null }>;
export type InterviewReminderV1 = DomainEvent<'scheduling.interview_reminder', InterviewRef & { startsAt: string; kind: '24H' | '1H' }>;

/**
 * The review team decided on a reported thing (or it was hidden automatically after several reports).
 * Alerts: reporters whose reports were closed hear "we reviewed it" (never the outcome); the owner hears if it was hidden or shown again.
 */
export type ModerationDecidedV1 = DomainEvent<
  'moderation.decided',
  {
    targetType: 'TEACHER' | 'JOB' | 'MESSAGE';
    targetId: string;
    action: 'DISMISS' | 'HIDE' | 'SUSPEND' | 'RESTORE' | 'REINSTATE' | 'AUTO_HIDE';
    /** Name, job title or start of the message, as reported. */
    label: string;
    reviewedReporterIds: string[];
    /** The teacher or message sender (for a job, see subjectSchoolId). */
    subjectUserId: string | null;
    subjectSchoolId: string | null;
    becameHidden: boolean;
    becameVisible: boolean;
  }
>;

export type AnyDomainEvent =
  | UserRegisteredV1
  | UserRolesChangedV1
  | ApplicationStatusChangedV1
  | ApplicationSubmittedV1
  | TeacherProfileSavedV1
  | SchoolCreatedV1
  | SchoolVerificationRequestedV1
  | JobStatusChangedV1
  | TeacherChecksChangedV1
  | SchoolVerificationDecidedV1
  | UnreadMessageReminderV1
  | InterviewProposedV1
  | InterviewBookedV1
  | ModerationDecidedV1
  | InterviewCancelledV1
  | InterviewReminderV1;
export type DomainEventName = AnyDomainEvent['name'];
export type EventOf<N extends DomainEventName> = Extract<AnyDomainEvent, { name: N }>;
