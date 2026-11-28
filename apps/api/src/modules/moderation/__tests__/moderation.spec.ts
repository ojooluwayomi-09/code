import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, type ReportTargetType } from '@r2t/contracts';
import type { AppError } from '../../../core/http/app-error';
import type { ActionRecord, NewAction, NewReport, ReportRecord } from '../moderation.types';
import { CreateReportUseCase } from '../use-cases/report.use-case';
import { DecideReportCaseUseCase, GetReportCaseUseCase, ReportQueueUseCase } from '../use-cases/review.use-cases';
import { ReportTargets } from '../use-cases/targets';

class FakeReports {
  rows: ReportRecord[] = [];
  acts: (ActionRecord & { targetType: ReportTargetType; targetId: string })[] = [];
  private n = 0;
  async exists(by: string, type: ReportTargetType, id: string) { return this.rows.some((r) => r.reporterUserId === by && r.targetType === type && r.targetId === id); }
  async countSince(by: string, since: Date) { return this.rows.filter((r) => r.reporterUserId === by && r.createdAt >= since).length; }
  async create(r: NewReport, at: Date) {
    this.rows.push({ ...r, id: `r${++this.n}`, status: 'OPEN', createdAt: at, resolvedAt: null });
    return true;
  }
  async listOpen() { return this.rows.filter((r) => r.status === 'OPEN'); }
  async listForTarget(type: ReportTargetType, id: string) { return this.rows.filter((r) => r.targetType === type && r.targetId === id); }
  async resolveOpen(type: ReportTargetType, id: string, status: 'DISMISSED' | 'ACTIONED', at: Date) {
    const open = this.rows.filter((r) => r.targetType === type && r.targetId === id && r.status === 'OPEN');
    for (const r of open) Object.assign(r, { status, resolvedAt: at });
    return open.length;
  }
  async openReporterCount(type: ReportTargetType, id: string) {
    return new Set(this.rows.filter((r) => r.targetType === type && r.targetId === id && r.status === 'OPEN').map((r) => r.reporterUserId)).size;
  }
  async addAction(targetType: ReportTargetType, targetId: string, a: NewAction, at: Date) {
    this.acts.push({ targetType, targetId, ...a, createdAt: at });
  }
  async actions(type: ReportTargetType, id: string) { return this.acts.filter((a) => a.targetType === type && a.targetId === id); }
}

const MSG_ID = '0190a0b0-0000-7000-8000-000000000001';
const hidden = new Set<string>();
const schoolJobsHidden: Date[] = [];
const teachers = {
  async setHiddenByModeration(id: string, h: boolean) { if (h) hidden.add(id); else hidden.delete(id); return true; },
  async isHiddenByModeration(id: string) { return hidden.has(id); },
  async idBySlug(slug: string) { return slug === 'ada-obi' ? 'teacher-1' : null; },
  async getSummary(id: string) { return id === 'teacher-1' ? { userId: 'teacher-1', slug: 'ada-obi', fullName: 'Ada Obi' } : null; },
};
const jobs = {
  async summaryBySlug(slug: string) { return slug === 'maths-ikeja' ? { id: 'job-1', slug, title: 'Maths teacher', schoolId: 'school-1' } : null; },
  async summary(id: string) { return id === 'job-1' ? { slug: 'maths-ikeja', hiddenByModeration: hidden.has(id) } : null; },
  async setHiddenByModeration(id: string, h: boolean) { if (h) hidden.add(id); else hidden.delete(id); return true; },
  async hideAllForSchool(_s: string, at: Date) { schoolJobsHidden.push(at); hidden.add('job-1'); return 2; },
  async unhideForSchool(_s: string, at: Date) { if (schoolJobsHidden.some((d) => d.getTime() === at.getTime())) hidden.delete('job-1'); return 2; },
};
const schools = {
  async roleOf(userId: string, schoolId: string) { return userId === 'owner' && schoolId === 'school-1' ? 'OWNER' : null; },
  async publicSummaries(ids: string[]) { return new Map(ids.map((id) => [id, { name: 'Bright Future School' }])); },
  async ownerIds() { return ['owner'] as string[]; },
};
const messaging = {
  async setRemoved(id: string, h: boolean) { if (h) hidden.add(id); else hidden.delete(id); return true; },
  async isRemoved(id: string) { return hidden.has(id); },
  async messageForReport(id: string, userId: string) {
    if (id !== MSG_ID || !['teacher-1', 'owner'].includes(userId)) return null;
    return { id, body: 'Send ₦20,000 for the application form   to this account', senderUserId: 'owner', side: 'SCHOOL', schoolId: 'school-1', teacherId: 'teacher-1', viewerSide: userId === 'owner' ? 'SCHOOL' : 'TEACHER' };
  },
};
const identity = {
  suspended: new Set<string>(),
  unverified: new Set<string>(),
  async requireVerified(id: string) { if (this.unverified.has(id)) throw Object.assign(new Error('x'), { code: ErrorCode.VERIFICATION_REQUIRED }); },
  async suspend(ids: string[]) { const done = ids.filter((i) => !this.suspended.has(i)); done.forEach((i) => this.suspended.add(i)); return done; },
  async reinstate(ids: string[]) { const done = ids.filter((i) => this.suspended.has(i)); done.forEach((i) => this.suspended.delete(i)); return done; },
  async suspendedAmong(ids: string[]) { return new Set(ids.filter((i) => this.suspended.has(i))); },
};
let now = new Date('2027-01-10T09:00:00Z');
const clock = { now: () => now };
const events = { published: [] as { name: string; payload: Record<string, unknown> }[], async publish(e: never) { this.published.push(e); } };
const uow = { run: <T,>(fn: () => Promise<T>) => fn() };
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('reports', () => {
  let reports: FakeReports, create: CreateReportUseCase, queue: ReportQueueUseCase, getCase: GetReportCaseUseCase, decide: DecideReportCaseUseCase;
  beforeEach(() => {
    reports = new FakeReports();
    now = new Date('2027-01-10T09:00:00Z');
    hidden.clear(); schoolJobsHidden.length = 0; events.published = []; identity.suspended.clear(); identity.unverified.clear();
    const targets = new ReportTargets(teachers as never, jobs as never, schools as never, messaging as never);
    create = new CreateReportUseCase(reports as never, targets, identity as never, events as never, uow as never, clock as never);
    queue = new ReportQueueUseCase(reports as never);
    getCase = new GetReportCaseUseCase(reports as never, targets, identity as never);
    decide = new DecideReportCaseUseCase(reports as never, targets, getCase, identity as never, jobs as never, events as never, uow as never, clock as never);
  });

  it('reports a teacher profile, a job or a message, keeping a copy of what was reported', async () => {
    await create.execute('school-user', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    await create.execute('someone', { targetType: 'JOB', target: 'maths-ikeja', reason: 'MISLEADING', details: 'Pay is not what it says' });
    await create.execute('teacher-1', { targetType: 'MESSAGE', target: MSG_ID, reason: 'SCAM' });
    expect(reports.rows.map((r) => [r.targetType, r.targetId, r.targetLabel, r.subjectUserId, r.subjectSchoolId])).toEqual([
      ['TEACHER', 'teacher-1', 'Ada Obi', 'teacher-1', null],
      ['JOB', 'job-1', 'Maths teacher at Bright Future School', null, 'school-1'],
      ['MESSAGE', MSG_ID, 'Send ₦20,000 for the application form to this account', 'owner', 'school-1'],
    ]);
    expect(reports.rows[2]!.targetContent).toContain('form   to');
  });

  it('long messages get a short label', async () => {
    const long = { ...messaging, async messageForReport() { return { id: MSG_ID, body: 'x'.repeat(200), senderUserId: 'owner', side: 'SCHOOL', schoolId: 'school-1', teacherId: 'teacher-1', viewerSide: 'TEACHER' }; } };
    const c = new CreateReportUseCase(reports as never, new ReportTargets(teachers as never, jobs as never, schools as never, long as never), identity as never, events as never, uow as never, clock as never);
    await c.execute('teacher-1', { targetType: 'MESSAGE', target: MSG_ID, reason: 'SPAM' });
    expect(reports.rows[0]!.targetLabel).toHaveLength(80);
    expect(reports.rows[0]!.targetLabel.endsWith('…')).toBe(true);
  });

  it('unknown things, and messages you are not part of, are not found', async () => {
    expect(await codeOf(create.execute('x', { targetType: 'TEACHER', target: 'nobody', reason: 'FAKE' }))).toBe(ErrorCode.REPORT_TARGET_NOT_FOUND);
    expect(await codeOf(create.execute('x', { targetType: 'JOB', target: 'draft-job', reason: 'FAKE' }))).toBe(ErrorCode.REPORT_TARGET_NOT_FOUND);
    expect(await codeOf(create.execute('stranger', { targetType: 'MESSAGE', target: MSG_ID, reason: 'SCAM' }))).toBe(ErrorCode.REPORT_TARGET_NOT_FOUND);
    expect(await codeOf(create.execute('teacher-1', { targetType: 'MESSAGE', target: 'not-a-uuid', reason: 'SCAM' }))).toBe(ErrorCode.REPORT_TARGET_NOT_FOUND);
  });

  it("you can't report yourself, your own school's job, or your own team's message", async () => {
    expect(await codeOf(create.execute('teacher-1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' }))).toBe(ErrorCode.CANNOT_REPORT_SELF);
    expect(await codeOf(create.execute('owner', { targetType: 'JOB', target: 'maths-ikeja', reason: 'FAKE' }))).toBe(ErrorCode.CANNOT_REPORT_SELF);
    expect(await codeOf(create.execute('owner', { targetType: 'MESSAGE', target: MSG_ID, reason: 'SPAM' }))).toBe(ErrorCode.CANNOT_REPORT_SELF);
  });

  it('one report per person per thing, and at most 10 a day', async () => {
    await create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    expect(await codeOf(create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'SPAM' }))).toBe(ErrorCode.ALREADY_REPORTED);
    for (let i = 0; i < 9; i++) reports.rows.push({ ...reports.rows[0]!, id: `bulk${i}`, targetId: `t${i}` });
    expect(await codeOf(create.execute('u1', { targetType: 'JOB', target: 'maths-ikeja', reason: 'FAKE' }))).toBe(ErrorCode.REPORT_LIMIT_REACHED);
    now = new Date('2027-01-11T09:00:01Z');
    await create.execute('u1', { targetType: 'JOB', target: 'maths-ikeja', reason: 'FAKE' });
  });

  it('a race on the same report is still refused', async () => {
    reports.create = async () => false;
    expect(await codeOf(create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' }))).toBe(ErrorCode.ALREADY_REPORTED);
  });

  it('the queue groups reports by thing: urgent first, then oldest', async () => {
    await create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    now = new Date('2027-01-10T10:00:00Z');
    await create.execute('u2', { targetType: 'TEACHER', target: 'ada-obi', reason: 'MISLEADING' });
    await create.execute('teacher-1', { targetType: 'MESSAGE', target: MSG_ID, reason: 'SCAM' });
    const q = await queue.execute();
    expect(q.items.map((c) => [c.targetType, c.priority, c.openReports])).toEqual([['MESSAGE', 'HIGH', 1], ['TEACHER', 'NORMAL', 2]]);
    expect(q.items[1]).toMatchObject({ reasons: ['FAKE', 'MISLEADING'], firstReportedAt: '2027-01-10T09:00:00.000Z', lastReportedAt: '2027-01-10T10:00:00.000Z' });
  });

  it('a case shows every report, a link to the page, and the decision history', async () => {
    await create.execute('u1', { targetType: 'JOB', target: 'maths-ikeja', reason: 'OTHER', details: 'They asked me to pay for training' });
    const c = await getCase.execute('JOB', 'job-1');
    expect(c).toMatchObject({ label: 'Maths teacher at Bright Future School', link: '/jobs/maths-ikeja', content: null, priority: 'NORMAL', history: [] });
    expect(c.reports).toEqual([expect.objectContaining({ reason: 'OTHER', details: 'They asked me to pay for training', status: 'OPEN', reporterId: 'u1' })]);
    await create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    expect((await getCase.execute('TEACHER', 'teacher-1')).link).toBe('/t/ada-obi');
    await create.execute('teacher-1', { targetType: 'MESSAGE', target: MSG_ID, reason: 'SCAM' });
    expect((await getCase.execute('MESSAGE', MSG_ID)).link).toBeNull();
    expect(await codeOf(getCase.execute('JOB', 'nothing-reported'))).toBe(ErrorCode.REPORT_CASE_NOT_FOUND);
  });

  it('dismissing closes every open report and records the decision', async () => {
    await create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    await create.execute('u2', { targetType: 'TEACHER', target: 'ada-obi', reason: 'SPAM' });
    const c = await decide.execute('admin', 'TEACHER', 'teacher-1', { action: 'DISMISS', note: 'Profile checks out' });
    expect(c.reports.map((r) => r.status)).toEqual(['DISMISSED', 'DISMISSED']);
    expect(c.history).toEqual([{ action: 'DISMISS', note: 'Profile checks out', at: '2027-01-10T09:00:00.000Z', automatic: false, accounts: 0 }]);
    expect(c.allowedActions).toEqual(['HIDE', 'SUSPEND']);
    expect((await queue.execute()).items).toEqual([]);
    expect(await codeOf(decide.execute('admin', 'TEACHER', 'teacher-1', { action: 'DISMISS', note: 'again' }))).toBe(ErrorCode.NOT_AWAITING_REVIEW);
    expect(await codeOf(decide.execute('admin', 'JOB', 'job-1', { action: 'DISMISS', note: 'none' }))).toBe(ErrorCode.REPORT_CASE_NOT_FOUND);
  });

  it("reviewers can't decide on reports about themselves or their own school", async () => {
    await create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    await create.execute('u1', { targetType: 'JOB', target: 'maths-ikeja', reason: 'FAKE' });
    expect(await codeOf(decide.execute('teacher-1', 'TEACHER', 'teacher-1', { action: 'DISMISS', note: 'fine' }))).toBe(ErrorCode.FORBIDDEN);
    expect(await codeOf(decide.execute('owner', 'JOB', 'job-1', { action: 'DISMISS', note: 'fine' }))).toBe(ErrorCode.FORBIDDEN);
  });

  it('only people with a confirmed email and verified phone can report', async () => {
    identity.unverified.add('u1');
    expect(await codeOf(create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' }))).toBe(ErrorCode.VERIFICATION_REQUIRED);
  });

  it('3 separate reporters hide it automatically until reviewed; dismissing shows it again', async () => {
    await create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    await create.execute('u2', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    expect(hidden.has('teacher-1')).toBe(false);
    await create.execute('u3', { targetType: 'TEACHER', target: 'ada-obi', reason: 'SPAM' });
    expect(hidden.has('teacher-1')).toBe(true);
    let c = await getCase.execute('TEACHER', 'teacher-1');
    expect(c.history).toEqual([expect.objectContaining({ action: 'AUTO_HIDE', automatic: true, note: 'Hidden after 3 separate reports, until reviewed' })]);
    expect(c.allowedActions).toEqual(['DISMISS', 'SUSPEND', 'RESTORE']);
    await create.execute('u4', { targetType: 'TEACHER', target: 'ada-obi', reason: 'SPAM' });
    expect((await getCase.execute('TEACHER', 'teacher-1')).history).toHaveLength(1);
    expect(events.published[0]!.payload).toMatchObject({ action: 'AUTO_HIDE', becameHidden: true, reviewedReporterIds: [], subjectUserId: 'teacher-1' });
    c = await decide.execute('admin', 'TEACHER', 'teacher-1', { action: 'DISMISS', note: 'Coordinated false reports' });
    expect(c.state.hidden).toBe(false);
    expect(events.published[1]!.payload).toMatchObject({ action: 'DISMISS', becameHidden: false, becameVisible: true, reviewedReporterIds: ['u1', 'u2', 'u3', 'u4'] });
  });

  it('dismissing new reports does not undo a reviewer\'s own hide', async () => {
    await create.execute('u1', { targetType: 'JOB', target: 'maths-ikeja', reason: 'MISLEADING' });
    await decide.execute('admin', 'JOB', 'job-1', { action: 'HIDE', note: 'Pay is false' });
    reports.rows.push({ ...reports.rows[0]!, id: 'later', reporterUserId: 'u9', status: 'OPEN' });
    const c = await decide.execute('admin', 'JOB', 'job-1', { action: 'DISMISS', note: 'Duplicate of earlier' });
    expect(c.state.hidden).toBe(true);
  });

  it('hide, then restore; reports are closed as acted on, then dismissed', async () => {
    await create.execute('teacher-1', { targetType: 'MESSAGE', target: MSG_ID, reason: 'SCAM' });
    let c = await decide.execute('admin', 'MESSAGE', MSG_ID, { action: 'HIDE', note: 'Asking for money' });
    expect(events.published[0]).toMatchObject({ name: 'moderation.decided', payload: { becameHidden: true, reviewedReporterIds: ['teacher-1'], subjectUserId: 'owner', subjectSchoolId: 'school-1' } });
    expect([c.state.hidden, c.reports[0]!.status, c.allowedActions.join()]).toEqual([true, 'ACTIONED', 'SUSPEND,RESTORE']);
    expect(await codeOf(decide.execute('admin', 'MESSAGE', MSG_ID, { action: 'HIDE', note: 'again' }))).toBe(ErrorCode.NOT_AWAITING_REVIEW);
    c = await decide.execute('admin', 'MESSAGE', MSG_ID, { action: 'RESTORE', note: 'Was a real uniform fee' });
    expect([c.state.hidden, c.allowedActions.join()]).toEqual([false, 'HIDE,SUSPEND']);
  });

  it('suspending a message sender, then reinstating them', async () => {
    await create.execute('teacher-1', { targetType: 'MESSAGE', target: MSG_ID, reason: 'HARASSMENT' });
    let c = await decide.execute('admin', 'MESSAGE', MSG_ID, { action: 'SUSPEND', note: 'Threats' });
    expect([...identity.suspended]).toEqual(['owner']);
    expect([c.state.hidden, c.state.suspendedAccounts, c.history[0]!.accounts, c.allowedActions.join()]).toEqual([true, 1, 1, 'RESTORE,REINSTATE']);
    c = await decide.execute('admin', 'MESSAGE', MSG_ID, { action: 'REINSTATE', note: 'Appeal accepted' });
    expect([identity.suspended.size, c.state.suspendedAccounts, c.state.hidden]).toEqual([0, 0, true]);
  });

  it('suspending a teacher hides their profile; an already-hidden one stays hidden', async () => {
    await create.execute('u1', { targetType: 'TEACHER', target: 'ada-obi', reason: 'FAKE' });
    await decide.execute('admin', 'TEACHER', 'teacher-1', { action: 'HIDE', note: 'Fake photo' });
    const c = await decide.execute('admin', 'TEACHER', 'teacher-1', { action: 'SUSPEND', note: 'Fake documents too' });
    expect([c.state.hidden, [...identity.suspended].join()]).toEqual([true, 'teacher-1']);
  });

  it("suspending a job's school: owners suspended, all its jobs hidden; reinstating brings them back", async () => {
    await create.execute('u1', { targetType: 'JOB', target: 'maths-ikeja', reason: 'SCAM' });
    let c = await decide.execute('admin', 'JOB', 'job-1', { action: 'SUSPEND', note: 'Fake school' });
    expect([[...identity.suspended].join(), schoolJobsHidden.length, c.state.hidden]).toEqual(['owner', 1, true]);
    c = await decide.execute('admin', 'JOB', 'job-1', { action: 'REINSTATE', note: 'CAC confirmed real' });
    expect([identity.suspended.size, c.state.hidden]).toEqual([0, false]);
  });
});
