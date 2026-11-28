import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  CHECK_LABELS, type ApplicationStatusChangedV1, type ApplicationSubmittedV1, type JobStatusChangedV1, type NotificationKind,
  type InterviewBookedV1, type InterviewCancelledV1, type InterviewProposedV1, type InterviewReminderV1,
  type ModerationDecidedV1, type SchoolVerificationDecidedV1, type TeacherChecksChangedV1, type UnreadMessageReminderV1,
} from '@r2t/contracts';
import { JobsFacade } from '../../jobs';
import { MatchingFacade } from '../../matching';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { NotifyService } from '../notify.service';

const ON = { promisify: true, suppressErrors: false } as const;
const whenFmt = new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Lagos' });
const when = (iso: string | null) => (iso ? whenFmt.format(new Date(iso)) : undefined);

const MODERATED_ITEM = { TEACHER: 'profile', JOB: 'job', MESSAGE: 'message' } as const;

/** Which alert the TEACHER gets for each move a school makes. */
const TO_TEACHER: Partial<Record<ApplicationStatusChangedV1['payload']['to'], NotificationKind>> = {
  VIEWED: 'APPLICATION_VIEWED', SHORTLISTED: 'SHORTLISTED', INTERVIEW: 'INTERVIEW_INVITE', OFFER: 'OFFER', HIRED: 'HIRED', REJECTED: 'NOT_SELECTED',
};

/**
 * Listens to other modules' events and decides who hears what. All alerts are idempotent:
 * a repeat delivery of the same event creates nothing new (dedupe key per event, person and channel).
 */
@Injectable()
export class AlertListeners {
  constructor(
    private readonly notify: NotifyService,
    private readonly jobs: JobsFacade,
    private readonly schools: SchoolsFacade,
    private readonly teachers: TeachersFacade,
    private readonly matching: MatchingFacade,
  ) {}

  private async names(jobId: string, schoolId: string, teacherId?: string) {
    const [job, schools, teacher] = await Promise.all([
      this.jobs.summary(jobId), this.schools.publicSummaries([schoolId]), teacherId ? this.teachers.getSummary(teacherId) : null,
    ]);
    return { jobTitle: job?.title, jobSlug: job?.slug, schoolName: schools.get(schoolId)?.name, teacherName: teacher?.fullName };
  }

  @OnEvent('applications.submitted', ON)
  async onSubmitted(e: ApplicationSubmittedV1): Promise<void> {
    const { applicationId, jobId, schoolId, teacherId } = e.payload;
    const n = await this.names(jobId, schoolId, teacherId);
    await this.notify.notify(e, 'APPLICATION_RECEIVED', await this.schools.teamMemberIds(schoolId), n, `/school/applications/${applicationId}`);
  }

  @OnEvent('applications.status_changed', ON)
  async onStatusChanged(e: ApplicationStatusChangedV1): Promise<void> {
    const { applicationId, jobId, schoolId, teacherId, to, actorUserId } = e.payload;
    const teacherActed = actorUserId === teacherId;
    if (teacherActed) {
      // The teacher withdrew, or accepted an offer: tell the school team.
      const kind: NotificationKind | null = to === 'WITHDRAWN' ? 'WITHDRAWN' : to === 'HIRED' ? 'HIRED' : null;
      if (!kind) return;
      const n = await this.names(jobId, schoolId, teacherId);
      await this.notify.notify(e, kind, await this.schools.teamMemberIds(schoolId), n, `/school/applications/${applicationId}`);
      return;
    }
    const kind = TO_TEACHER[to];
    if (!kind) return;
    const { teacherName: _omit, ...n } = await this.names(jobId, schoolId);
    await this.notify.notify(e, kind, [teacherId], { ...n, jobClosed: actorUserId === null }, '/teacher/applications');
  }

  /** First publish only (not reopening), so teachers aren't alerted twice about the same job. */
  @OnEvent('jobs.status_changed', ON)
  async onJobStatusChanged(e: JobStatusChangedV1): Promise<void> {
    if (e.payload.from !== 'DRAFT' || e.payload.to !== 'OPEN') return;
    const n = await this.names(e.payload.jobId, e.payload.schoolId);
    const teacherIds = await this.matching.teacherIdsForJob(e.payload.jobId);
    await this.notify.notify(e, 'NEW_MATCHING_JOB', teacherIds, n, n.jobSlug ? `/jobs/${n.jobSlug}` : '/teacher/jobs');
  }

  @OnEvent('verification.teacher_checks_changed', ON)
  async onCheckDecided(e: TeacherChecksChangedV1): Promise<void> {
    const { teacherId, verifiedTypes, decided } = e.payload;
    const completedBadge = decided.decision === 'APPROVE' && ['ID_DOCUMENT', 'DEGREE', 'TRCN'].every((t) => verifiedTypes.includes(t as never));
    const kind: NotificationKind = decided.decision === 'REJECT' ? 'CHECK_REJECTED' : completedBadge ? 'BADGE_EARNED' : 'CHECK_APPROVED';
    // The rejection reason is shown on the verification page; the alert points there.
    await this.notify.notify(e, kind, [teacherId], { documentLabel: CHECK_LABELS[decided.type] }, '/teacher/verification');
  }

  /** A message has been unread for 10+ minutes: tell the side that hasn't read it (who sent it is named). */
  @OnEvent('messaging.unread_reminder', ON)
  async onUnreadMessage(e: UnreadMessageReminderV1): Promise<void> {
    const { conversationId, jobId, schoolId, teacherId, recipientSide } = e.payload;
    const n = await this.names(jobId, schoolId, teacherId);
    const toTeacher = recipientSide === 'TEACHER';
    await this.notify.notify(
      e, 'NEW_MESSAGE', toTeacher ? [teacherId] : await this.schools.teamMemberIds(schoolId),
      toTeacher ? { jobTitle: n.jobTitle, schoolName: n.schoolName } : { jobTitle: n.jobTitle, teacherName: n.teacherName },
      `/messages/${conversationId}`,
    );
  }

  // ---- Moderation ----

  /**
   * Reporters hear only that their report was reviewed (never the outcome).
   * The owner hears when their profile, job or message was hidden or shown again. Suspended accounts get nothing (they can't sign in).
   */
  @OnEvent('moderation.decided', ON)
  async onModerationDecided(e: ModerationDecidedV1): Promise<void> {
    const { targetType, targetId, action, label, reviewedReporterIds, subjectUserId, subjectSchoolId, becameHidden, becameVisible } = e.payload;
    const itemKind = MODERATED_ITEM[targetType];
    if (reviewedReporterIds.length) await this.notify.notify(e, 'REPORT_REVIEWED', reviewedReporterIds, { itemLabel: label }, null);
    if (!becameHidden && !becameVisible) return;
    const owners = targetType === 'JOB' ? (subjectSchoolId ? await this.schools.teamMemberIds(subjectSchoolId) : []) : subjectUserId ? [subjectUserId] : [];
    const link = targetType === 'TEACHER' ? '/teacher/profile' : targetType === 'JOB' ? `/school/jobs/${targetId}` : '/messages';
    await this.notify.notify(e, becameHidden ? 'CONTENT_HIDDEN' : 'CONTENT_RESTORED', owners, { itemKind, itemLabel: label, automatic: action === 'AUTO_HIDE' }, link);
  }

  // ---- Interviews ----

  @OnEvent('scheduling.interview_proposed', ON)
  async onInterviewProposed(e: InterviewProposedV1): Promise<void> {
    const { jobTitle, schoolName } = await this.names(e.payload.jobId, e.payload.schoolId);
    await this.notify.notify(e, 'INTERVIEW_TIMES', [e.payload.teacherId], { jobTitle, schoolName }, '/teacher/applications');
  }

  @OnEvent('scheduling.interview_booked', ON)
  async onInterviewBooked(e: InterviewBookedV1): Promise<void> {
    const n = await this.names(e.payload.jobId, e.payload.schoolId, e.payload.teacherId);
    await this.notify.notify(e, 'INTERVIEW_BOOKED', await this.schools.teamMemberIds(e.payload.schoolId),
      { jobTitle: n.jobTitle, teacherName: n.teacherName, when: when(e.payload.startsAt) }, `/school/applications/${e.payload.applicationId}`);
  }

  @OnEvent('scheduling.interview_cancelled', ON)
  async onInterviewCancelled(e: InterviewCancelledV1): Promise<void> {
    const { jobTitle } = await this.names(e.payload.jobId, e.payload.schoolId);
    const toTeacher = e.payload.by === 'SCHOOL';
    await this.notify.notify(e, 'INTERVIEW_CANCELLED', toTeacher ? [e.payload.teacherId] : await this.schools.teamMemberIds(e.payload.schoolId),
      { jobTitle, when: when(e.payload.startsAt) }, toTeacher ? '/teacher/applications' : `/school/applications/${e.payload.applicationId}`);
  }

  /** Both sides, 24 hours and 1 hour before. */
  @OnEvent('scheduling.interview_reminder', ON)
  async onInterviewReminder(e: InterviewReminderV1): Promise<void> {
    const n = await this.names(e.payload.jobId, e.payload.schoolId, e.payload.teacherId);
    const base = { jobTitle: n.jobTitle, when: when(e.payload.startsAt), reminderKind: e.payload.kind };
    await this.notify.notify(e, 'INTERVIEW_REMINDER', [e.payload.teacherId], { ...base, schoolName: n.schoolName }, '/teacher/applications');
    await this.notify.notify(e, 'INTERVIEW_REMINDER', await this.schools.teamMemberIds(e.payload.schoolId), { ...base, teacherName: n.teacherName }, `/school/applications/${e.payload.applicationId}`);
  }

  @OnEvent('schools.verification_decided', ON)
  async onSchoolDecided(e: SchoolVerificationDecidedV1): Promise<void> {
    const name = (await this.schools.publicSummaries([e.payload.schoolId])).get(e.payload.schoolId)?.name;
    await this.notify.notify(
      e, e.payload.decision === 'APPROVE' ? 'SCHOOL_VERIFIED' : 'SCHOOL_NOT_VERIFIED', await this.schools.teamMemberIds(e.payload.schoolId),
      { schoolName: name, reason: e.payload.reason }, '/school/dashboard',
    );
  }
}
