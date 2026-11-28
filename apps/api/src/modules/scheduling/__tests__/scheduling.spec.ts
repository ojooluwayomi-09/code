import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, type ApplicationStatus, type ProposeInterview, type SchoolMemberRole } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import { InterviewReminderJob } from '../reminder.job';
import type { InterviewRecord, Side } from '../scheduling.types';
import {
  BookInterviewUseCase, CancelInterviewUseCase, GetInterviewUseCase, InterviewAccess, InterviewCalendarUseCase, ProposeInterviewUseCase,
} from '../use-cases/interview.use-cases';

class FakeInterviews {
  rows: InterviewRecord[] = [];
  private n = 0;
  private slotN = 0;
  private slots(p: ProposeInterview) { return p.slots.map((s) => ({ id: `s${++this.slotN}`, startsAt: new Date(s) })); }
  async latestFor(appId: string) { return [...this.rows].reverse().find((r) => r.applicationId === appId) ?? null; }
  async findById(id: string) { return this.rows.find((r) => r.id === id) ?? null; }
  async create(d: { applicationId: string; jobId: string; schoolId: string; teacherId: string }, p: ProposeInterview) {
    const r: InterviewRecord = { id: `i${++this.n}`, ...d, status: 'PROPOSED', mode: p.mode, durationMinutes: p.durationMinutes, location: p.location ?? null, notes: p.notes ?? null,
      bookedSlotId: null, bookedStartsAt: null, cancelledBy: null, cancelReason: null, reminded24hAt: null, reminded1hAt: null, slots: this.slots(p) };
    this.rows.push(r);
    return r;
  }
  async replaceProposal(id: string, _u: string, p: ProposeInterview) { const r = (await this.findById(id))!; Object.assign(r, { mode: p.mode, slots: this.slots(p) }); return r; }
  async book(id: string, slotId: string, startsAt: Date) { const r = (await this.findById(id))!; if (r.status !== 'PROPOSED') return false; Object.assign(r, { status: 'BOOKED', bookedSlotId: slotId, bookedStartsAt: startsAt }); return true; }
  async cancel(id: string, by: Side, reason: string | null) { const r = (await this.findById(id))!; if (r.status === 'CANCELLED') return false; Object.assign(r, { status: 'CANCELLED', cancelledBy: by, cancelReason: reason }); return true; }
  async bookedStartingBetween(from: Date, to: Date) { return this.rows.filter((r) => r.status === 'BOOKED' && r.bookedStartsAt! > from && r.bookedStartsAt! <= to); }
  async markReminded(id: string, kind: '24H' | '1H', at: Date) { Object.assign((await this.findById(id))!, kind === '24H' ? { reminded24hAt: at } : { reminded1hAt: at }); }
}

let now = new Date('2027-01-10T09:00:00Z');
const clock = { now: () => new Date(now) };
const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000).toISOString();
const app = { id: 'app-1', jobId: 'job-1', schoolId: 'school-1', teacherId: 'teacher', status: 'INTERVIEW' as ApplicationStatus };
const applications = { async parties(id: string) { return id === app.id ? { ...app } : null; } };
const roles: Record<string, SchoolMemberRole> = { owner: 'OWNER' };
const schools = {
  async roleOf(u: string, s: string) { return s === 'school-1' ? roles[u] ?? null : null; },
  async publicSummaries() { return new Map([['school-1', { name: 'Bright Future' }]]); },
};
const jobs = { async summary() { return { title: 'SSS Maths', slug: 'sss-maths' }; } };
const events = { published: [] as { name: string; payload: { kind?: string } }[], async publish(e: never) { this.published.push(e); } };
const uow = { run: <T,>(fn: () => Promise<T>) => fn() };
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;
const PROPOSAL = (): ProposeInterview => ({ mode: 'IN_PERSON', durationMinutes: 30, location: '12 Allen Avenue, Ikeja', slots: [inHours(26), inHours(50)] });

describe('interview booking', () => {
  let repo: FakeInterviews, get: GetInterviewUseCase, propose: ProposeInterviewUseCase, book: BookInterviewUseCase, cancel: CancelInterviewUseCase, ics: InterviewCalendarUseCase, job: InterviewReminderJob;
  beforeEach(() => {
    repo = new FakeInterviews(); events.published = []; app.status = 'INTERVIEW'; now = new Date('2027-01-10T09:00:00Z');
    const access = new InterviewAccess(applications as never, schools as never);
    get = new GetInterviewUseCase(access, repo as never);
    propose = new ProposeInterviewUseCase(access, repo as never, events as never, uow as never, clock as never);
    book = new BookInterviewUseCase(access, repo as never, events as never, uow as never, clock as never);
    cancel = new CancelInterviewUseCase(access, repo as never, events as never, uow as never, clock as never);
    ics = new InterviewCalendarUseCase(access, repo as never, jobs as never, schools as never);
    job = new InterviewReminderJob(repo as never, events as never, uow as never, clock as never, { ROLE: 'http', OUTBOX_POLL_MS: 0 } as never);
  });

  it('school offers times; teacher books one; school can no longer re-propose until it is cancelled', async () => {
    const i = await propose.execute('owner', 'app-1', PROPOSAL());
    expect(i).toMatchObject({ status: 'PROPOSED', canPropose: true, canBook: false });
    const t = await get.execute('teacher', 'app-1');
    expect(t.interview).toMatchObject({ canBook: true, canPropose: false });
    const booked = await book.execute('teacher', i.id, i.slots[1]!.id);
    expect(booked).toMatchObject({ status: 'BOOKED', bookedStartsAt: i.slots[1]!.startsAt });
    expect(await codeOf(propose.execute('owner', 'app-1', PROPOSAL()))).toBe(ErrorCode.INTERVIEW_NOT_ALLOWED);
    expect(await codeOf(book.execute('teacher', i.id, i.slots[0]!.id))).toBe(ErrorCode.INTERVIEW_NOT_ALLOWED); // no double booking
    expect(events.published.map((e) => e.name)).toEqual(['scheduling.interview_proposed', 'scheduling.interview_booked']);
  });

  it('who may do what', async () => {
    expect(await codeOf(propose.execute('teacher', 'app-1', PROPOSAL()))).toBe(ErrorCode.INTERVIEW_NOT_ALLOWED);
    expect(await codeOf(propose.execute('stranger', 'app-1', PROPOSAL()))).toBe(ErrorCode.INTERVIEW_NOT_FOUND);
    const i = await propose.execute('owner', 'app-1', PROPOSAL());
    expect(await codeOf(book.execute('owner', i.id, i.slots[0]!.id))).toBe(ErrorCode.INTERVIEW_NOT_ALLOWED);
    app.status = 'SHORTLISTED';
    expect(await codeOf(propose.execute('owner', 'app-1', PROPOSAL()))).toBe(ErrorCode.INTERVIEW_NOT_ALLOWED); // invite to interview first
  });

  it('rejects bad times', async () => {
    expect(await codeOf(propose.execute('owner', 'app-1', { ...PROPOSAL(), slots: [inHours(0.5)] }))).toBe(ErrorCode.INVALID_SLOTS);
    expect(await codeOf(propose.execute('owner', 'app-1', { ...PROPOSAL(), slots: [inHours(26), inHours(26.2)] }))).toBe(ErrorCode.INVALID_SLOTS);
  });

  it('new times replace unbooked ones; cancel then re-propose after booking', async () => {
    const a = await propose.execute('owner', 'app-1', PROPOSAL());
    const b = await propose.execute('owner', 'app-1', { ...PROPOSAL(), slots: [inHours(72)] });
    expect(b.id).toBe(a.id);
    expect(b.slots).toHaveLength(1);
    await book.execute('teacher', b.id, b.slots[0]!.id);
    const c = await cancel.execute('teacher', b.id, 'Clash with an exam');
    expect(c).toMatchObject({ status: 'CANCELLED', cancelledBy: 'TEACHER', cancelReason: 'Clash with an exam' });
    const fresh = await propose.execute('owner', 'app-1', PROPOSAL());
    expect(fresh.id).not.toBe(b.id);
  });

  it('calendar file for a booked interview', async () => {
    const i = await propose.execute('owner', 'app-1', PROPOSAL());
    expect(await codeOf(ics.execute('teacher', i.id))).toBe(ErrorCode.INTERVIEW_NOT_FOUND); // not booked yet
    await book.execute('teacher', i.id, i.slots[0]!.id);
    const file = await ics.execute('teacher', i.id);
    expect(file).toContain('BEGIN:VEVENT');
    expect(file).toContain('SUMMARY:Interview: SSS Maths (Bright Future)');
    expect(file).toContain('LOCATION:12 Allen Avenue\\, Ikeja');
    expect(file).toMatch(/DTSTART:20270111T110000Z/);
  });

  it('reminders 24h and 1h before, once each', async () => {
    const i = await propose.execute('owner', 'app-1', PROPOSAL()); // first slot 26h from now
    await book.execute('teacher', i.id, i.slots[0]!.id);
    expect(await job.run()).toBe(0);
    now = new Date(now.getTime() + 3 * 3_600_000); // 23h before
    expect(await job.run()).toBe(1);
    expect(await job.run()).toBe(0);
    now = new Date(now.getTime() + 22.5 * 3_600_000); // 30 min before
    expect(await job.run()).toBe(1);
    expect(events.published.filter((e) => e.name === 'scheduling.interview_reminder').map((e) => e.payload.kind)).toEqual(['24H', '1H']);
  });
});
