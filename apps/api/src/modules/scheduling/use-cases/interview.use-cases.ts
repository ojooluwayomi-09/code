import { Injectable } from '@nestjs/common';
import type { Interview, ProposeInterview, UpcomingInterview } from '@r2t/contracts';
import { checkSlots } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock } from '../../../core/time/clock';
import { ApplicationsFacade } from '../../applications';
import { JobsFacade } from '../../jobs';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { InterviewsRepository } from '../infrastructure/interviews.repository';
import { interviewNotFound, invalidSlots, notAllowed } from '../scheduling.errors';
import type { InterviewRecord, Side } from '../scheduling.types';

const SCHOOL_ROLES = ['OWNER', 'ADMIN', 'RECRUITER'];
/** Interviews can be arranged while the application is at the interview stage (or later, if moved on before booking). */
const SCHEDULABLE = ['INTERVIEW', 'OFFER'];

/** Who is looking: the application's teacher or its school team. Everyone else gets 404. */
@Injectable()
export class InterviewAccess {
  constructor(private readonly applications: ApplicationsFacade, private readonly schools: SchoolsFacade) {}

  async forApplication(userId: string, applicationId: string) {
    const app = await this.applications.parties(applicationId);
    if (!app) throw interviewNotFound();
    let side: Side | null = null;
    if (app.teacherId === userId) side = 'TEACHER';
    else if (SCHOOL_ROLES.includes((await this.schools.roleOf(userId, app.schoolId)) ?? '')) side = 'SCHOOL';
    if (!side) throw interviewNotFound();
    return { app, side };
  }
}

export const toView = (r: InterviewRecord, side: Side, appStatus: string): Interview => ({
  id: r.id, applicationId: r.applicationId, status: r.status, mode: r.mode, durationMinutes: r.durationMinutes,
  location: r.location, notes: r.notes,
  slots: r.slots.map((s) => ({ id: s.id, startsAt: s.startsAt.toISOString() })),
  bookedStartsAt: r.bookedStartsAt?.toISOString() ?? null,
  cancelledBy: r.cancelledBy, cancelReason: r.cancelReason,
  canBook: side === 'TEACHER' && r.status === 'PROPOSED',
  canCancel: r.status !== 'CANCELLED',
  canPropose: side === 'SCHOOL' && r.status !== 'BOOKED' && SCHEDULABLE.includes(appStatus),
});

const ref = (r: InterviewRecord) => ({ interviewId: r.id, applicationId: r.applicationId, jobId: r.jobId, schoolId: r.schoolId, teacherId: r.teacherId });

@Injectable()
export class GetInterviewUseCase {
  constructor(private readonly access: InterviewAccess, private readonly interviews: InterviewsRepository) {}

  async execute(userId: string, applicationId: string): Promise<{ interview: Interview | null; canPropose: boolean }> {
    const { app, side } = await this.access.forApplication(userId, applicationId);
    const r = await this.interviews.latestFor(applicationId);
    const canPropose = side === 'SCHOOL' && SCHEDULABLE.includes(app.status) && r?.status !== 'BOOKED';
    return { interview: r ? toView(r, side, app.status) : null, canPropose };
  }
}

/** School: offer 1–5 times. Replaces unbooked times; a booked interview must be cancelled first. */
@Injectable()
export class ProposeInterviewUseCase {
  constructor(private readonly access: InterviewAccess, private readonly interviews: InterviewsRepository, private readonly events: EventBus, private readonly uow: UnitOfWork, private readonly clock: Clock) {}

  async execute(userId: string, applicationId: string, p: ProposeInterview): Promise<Interview> {
    const { app, side } = await this.access.forApplication(userId, applicationId);
    if (side !== 'SCHOOL') throw notAllowed('Only the school can propose interview times.');
    if (!SCHEDULABLE.includes(app.status)) throw notAllowed('Invite the candidate to interview first.');
    const problem = checkSlots(p.slots.map((s) => new Date(s)), p.durationMinutes, this.clock.now());
    if (problem !== 'NONE') throw invalidSlots(problem);
    const current = await this.interviews.latestFor(applicationId);
    if (current?.status === 'BOOKED') throw notAllowed('An interview is already booked. Cancel it first to offer new times.');
    const r = await this.uow.run(async () => {
      const saved = current?.status === 'PROPOSED'
        ? await this.interviews.replaceProposal(current.id, userId, p)
        : await this.interviews.create({ applicationId, jobId: app.jobId, schoolId: app.schoolId, teacherId: app.teacherId, proposedByUserId: userId }, p);
      await this.events.publish(createEvent('scheduling.interview_proposed', ref(saved)));
      return saved;
    });
    return toView(r, side, app.status);
  }
}

/** Teacher: pick one offered time. */
@Injectable()
export class BookInterviewUseCase {
  constructor(private readonly access: InterviewAccess, private readonly interviews: InterviewsRepository, private readonly events: EventBus, private readonly uow: UnitOfWork, private readonly clock: Clock) {}

  async execute(userId: string, interviewId: string, slotId: string): Promise<Interview> {
    const r = await this.interviews.findById(interviewId);
    if (!r) throw interviewNotFound();
    const { app, side } = await this.access.forApplication(userId, r.applicationId);
    if (side !== 'TEACHER') throw notAllowed('Only the teacher picks the interview time.');
    const slot = r.slots.find((s) => s.id === slotId);
    if (!slot) throw notAllowed('That time is not one of the options.');
    if (slot.startsAt <= this.clock.now()) throw notAllowed('That time has passed. Ask the school for new times.');
    await this.uow.run(async () => {
      if (!(await this.interviews.book(r.id, slot.id, slot.startsAt))) throw notAllowed('This interview is no longer open for booking.');
      await this.events.publish(createEvent('scheduling.interview_booked', { ...ref(r), startsAt: slot.startsAt.toISOString() }));
    });
    return toView((await this.interviews.findById(r.id))!, side, app.status);
  }
}

@Injectable()
export class CancelInterviewUseCase {
  constructor(private readonly access: InterviewAccess, private readonly interviews: InterviewsRepository, private readonly events: EventBus, private readonly uow: UnitOfWork, private readonly clock: Clock) {}

  async execute(userId: string, interviewId: string, reason?: string): Promise<Interview> {
    const r = await this.interviews.findById(interviewId);
    if (!r) throw interviewNotFound();
    const { app, side } = await this.access.forApplication(userId, r.applicationId);
    await this.uow.run(async () => {
      if (!(await this.interviews.cancel(r.id, side, reason || null, this.clock.now()))) throw notAllowed('This interview is already cancelled.');
      await this.events.publish(createEvent('scheduling.interview_cancelled', { ...ref(r), by: side, startsAt: r.bookedStartsAt?.toISOString() ?? null }));
    });
    return toView((await this.interviews.findById(r.id))!, side, app.status);
  }
}

/** Booked interviews still to come, for the dashboards. */
@Injectable()
export class UpcomingInterviewsUseCase {
  constructor(private readonly interviews: InterviewsRepository, private readonly schools: SchoolsFacade, private readonly jobs: JobsFacade, private readonly teachers: TeachersFacade, private readonly clock: Clock) {}

  async execute(userId: string): Promise<UpcomingInterview[]> {
    const rows = await this.interviews.upcomingFor(userId, await this.schools.schoolIdsOf(userId), this.clock.now());
    const [jobs, schools, teachers] = await Promise.all([
      this.jobs.summaries(rows.map((r) => r.jobId)), this.schools.publicSummaries(rows.map((r) => r.schoolId)), this.teachers.candidateCards(rows.map((r) => r.teacherId)),
    ]);
    return rows.map((r) => ({
      id: r.id, applicationId: r.applicationId, startsAt: r.bookedStartsAt!.toISOString(), mode: r.mode, location: r.location,
      jobTitle: jobs.get(r.jobId)?.title ?? 'Job',
      withName: r.teacherId === userId ? schools.get(r.schoolId)?.name ?? 'School' : teachers.get(r.teacherId)?.fullName ?? 'Teacher',
    }));
  }
}

/** "Add to calendar" (.ics): works with Google, Apple and Outlook calendars. */
@Injectable()
export class InterviewCalendarUseCase {
  constructor(private readonly access: InterviewAccess, private readonly interviews: InterviewsRepository, private readonly jobs: JobsFacade, private readonly schools: SchoolsFacade) {}

  async execute(userId: string, interviewId: string): Promise<string> {
    const r = await this.interviews.findById(interviewId);
    if (!r || r.status !== 'BOOKED' || !r.bookedStartsAt) throw interviewNotFound();
    await this.access.forApplication(userId, r.applicationId);
    const [job, school] = await Promise.all([this.jobs.summary(r.jobId), this.schools.publicSummaries([r.schoolId]).then((m) => m.get(r.schoolId))]);
    const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = (s: string) => s.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
    const end = new Date(r.bookedStartsAt.getTime() + r.durationMinutes * 60_000);
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ready 2 Teach//Interviews//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:${r.id}@ready2teach.ng`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(r.bookedStartsAt)}`, `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(`Interview: ${job?.title ?? 'Teaching job'} (${school?.name ?? 'School'})`)}`,
      ...(r.location ? [`LOCATION:${esc(r.location)}`] : []),
      ...(r.notes ? [`DESCRIPTION:${esc(r.notes)}`] : []),
      'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Interview in 1 hour', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', '',
    ].join('\r\n');
  }
}

