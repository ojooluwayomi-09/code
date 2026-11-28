import { describe, expect, it } from 'vitest';
import { NotificationKindSchema, type NotificationKind } from '@r2t/contracts';
import { renderEmail } from '../email-layout';
import type { NewNotification } from '../infrastructure/notifications.repository';
import { AlertListeners } from '../listeners/alert.listeners';
import { NotifyService } from '../notify.service';
import { renderAlert } from '../notifications.templates';

class FakeRepo {
  rows: NewNotification[] = [];
  prefs = new Map<string, { emailEnabled: boolean; smsEnabled: boolean }>();
  async preferences() { return this.prefs; }
  async addMany(rows: NewNotification[]) {
    const fresh = rows.filter((r) => !this.rows.some((x) => x.dedupeKey === r.dedupeKey));
    this.rows.push(...fresh);
    return fresh.length;
  }
}
const identity = {
  async contacts(ids: string[]) {
    const all: Record<string, { phone: string; email: string | null }> = {
      teacher: { phone: '+2348030000001', email: 'amara@example.com' },
      noEmail: { phone: '+2348030000002', email: null },
      owner: { phone: '+2348030000003', email: 'owner@school.ng' },
      recruiter: { phone: '+2348030000004', email: null },
    };
    return new Map(ids.filter((i) => all[i]).map((i) => [i, all[i]!]));
  },
};
const clock = { now: () => new Date('2027-01-10T09:00:00Z') };
const evt = (name: string, payload: Record<string, unknown>, id = 'evt-1') => ({ name, version: 1, occurredAt: '2027-01-10T09:00:00Z', payload, id }) as never;
const make = () => { const repo = new FakeRepo(); return { repo, svc: new NotifyService(repo as never, identity as never, clock as never) }; };
const channels = (repo: FakeRepo, user: string) => repo.rows.filter((r) => r.userId === user).map((r) => r.channel).sort();

describe('notify', () => {
  it('interview invite: in-app + email + SMS', async () => {
    const { repo, svc } = make();
    await svc.notify(evt('x', {}), 'INTERVIEW_INVITE', ['teacher'], { jobTitle: 'SSS Maths', schoolName: 'Bright Future' }, '/teacher/applications');
    expect(channels(repo, 'teacher')).toEqual(['EMAIL', 'IN_APP', 'SMS']);
    expect(repo.rows.find((r) => r.channel === 'SMS')).toMatchObject({ address: '+2348030000001', status: 'PENDING' });
    expect(repo.rows.find((r) => r.channel === 'IN_APP')).toMatchObject({ status: 'SENT', link: '/teacher/applications' });
  });

  it('shortlisted: no SMS (not a key moment); no email address → in-app only', async () => {
    const { repo, svc } = make();
    await svc.notify(evt('x', {}), 'SHORTLISTED', ['teacher', 'noEmail'], {}, null);
    expect(channels(repo, 'teacher')).toEqual(['EMAIL', 'IN_APP']);
    expect(channels(repo, 'noEmail')).toEqual(['IN_APP']);
  });

  it('respects switched-off email/SMS and skips unknown or suspended accounts', async () => {
    const { repo, svc } = make();
    repo.prefs.set('teacher', { emailEnabled: false, smsEnabled: false });
    await svc.notify(evt('x', {}), 'OFFER', ['teacher', 'ghost'], {}, null);
    expect(channels(repo, 'teacher')).toEqual(['IN_APP']);
    expect(channels(repo, 'ghost')).toEqual([]);
  });

  it('the same event delivered twice alerts once', async () => {
    const { repo, svc } = make();
    await svc.notify(evt('x', {}, 'same'), 'OFFER', ['teacher'], {}, null);
    expect(await svc.notify(evt('x', {}, 'same'), 'OFFER', ['teacher'], {}, null)).toBe(0);
    expect(repo.rows).toHaveLength(3);
  });
});

describe('wording', () => {
  it('every kind renders a title and body; SMS texts fit in one message', () => {
    for (const kind of NotificationKindSchema.options as NotificationKind[]) {
      const r = renderAlert(kind, { jobTitle: 'SSS Further Mathematics Teacher', schoolName: 'Bright Future International College', teacherName: 'Amara Okafor', documentLabel: 'TRCN certificate', reason: 'blurry' });
      expect(r.title.length, kind).toBeGreaterThan(3);
      expect(r.body.length, kind).toBeGreaterThan(10);
      expect(r.sms.length, kind).toBeLessThanOrEqual(160);
    }
  });
  it('emails escape anything a user typed', () => {
    const e = renderEmail({ title: '<script>x</script>', body: 'Tom & Jerry', link: '/x' }, 'https://ready2teach.ng');
    expect(e.html).not.toContain('<script>');
    expect(e.html).toContain('Tom &amp; Jerry');
    expect(e.text).toContain('https://ready2teach.ng/x');
  });
});

describe('who hears what', () => {
  const setup = () => {
    const calls: { kind: string; to: string[]; data: Record<string, unknown> }[] = [];
    const notify = { async notify(_e: unknown, kind: string, to: string[], data: Record<string, unknown>) { calls.push({ kind, to, data }); return 1; } };
    const jobs = { async summary() { return { title: 'SSS Maths', slug: 'sss-maths-ab12' }; } };
    const schools = { async publicSummaries() { return new Map([['school-1', { name: 'Bright Future' }]]); }, async teamMemberIds() { return ['owner', 'recruiter']; } };
    const teachers = { async getSummary() { return { fullName: 'Amara Okafor' }; } };
    const matching = { async teacherIdsForJob() { return ['t1', 't2']; } };
    return { calls, l: new AlertListeners(notify as never, jobs as never, schools as never, teachers as never, matching as never) };
  };
  const moved = (to: string, actor: string | null) => evt('applications.status_changed', { applicationId: 'a1', jobId: 'j1', schoolId: 'school-1', teacherId: 'teacher', from: 'X', to, actorUserId: actor });

  it('new application → the school team', async () => {
    const { calls, l } = setup();
    await l.onSubmitted(evt('applications.submitted', { applicationId: 'a1', jobId: 'j1', schoolId: 'school-1', teacherId: 'teacher' }));
    expect(calls).toEqual([expect.objectContaining({ kind: 'APPLICATION_RECEIVED', to: ['owner', 'recruiter'] })]);
  });

  it('school moves → the teacher; teacher moves → the school', async () => {
    const { calls, l } = setup();
    await l.onStatusChanged(moved('INTERVIEW', 'owner'));
    await l.onStatusChanged(moved('HIRED', 'teacher'));
    await l.onStatusChanged(moved('WITHDRAWN', 'teacher'));
    await l.onStatusChanged(moved('REJECTED', null));
    expect(calls.map((c) => `${c.kind}→${c.to.join(',')}`)).toEqual(['INTERVIEW_INVITE→teacher', 'HIRED→owner,recruiter', 'WITHDRAWN→owner,recruiter', 'NOT_SELECTED→teacher']);
    expect(calls[3]!.data.jobClosed).toBe(true);
    expect(calls[0]!.data).not.toHaveProperty('teacherName');
  });

  it('new job → matching teachers, on first publish only', async () => {
    const { calls, l } = setup();
    await l.onJobStatusChanged(evt('jobs.status_changed', { jobId: 'j1', schoolId: 'school-1', from: 'DRAFT', to: 'OPEN' }));
    await l.onJobStatusChanged(evt('jobs.status_changed', { jobId: 'j1', schoolId: 'school-1', from: 'PAUSED', to: 'OPEN' }));
    expect(calls).toEqual([expect.objectContaining({ kind: 'NEW_MATCHING_JOB', to: ['t1', 't2'] })]);
  });

  it('unread message → whoever has not read it, with a link to the chat', async () => {
    const { calls, l } = setup();
    await l.onUnreadMessage(evt('m', { conversationId: 'c1', applicationId: 'a1', jobId: 'j1', schoolId: 'school-1', teacherId: 'teacher', recipientSide: 'TEACHER' }));
    await l.onUnreadMessage(evt('m', { conversationId: 'c1', applicationId: 'a1', jobId: 'j1', schoolId: 'school-1', teacherId: 'teacher', recipientSide: 'SCHOOL' }));
    expect(calls.map((c) => `${c.kind}→${c.to.join(',')}`)).toEqual(['NEW_MESSAGE→teacher', 'NEW_MESSAGE→owner,recruiter']);
    expect(calls[0]!.data).toMatchObject({ schoolName: 'Bright Future' });
    expect(calls[1]!.data).toMatchObject({ teacherName: 'Amara Okafor' });
  });

  it('verification: badge earned when the last check is approved; rejection otherwise', async () => {
    const { calls, l } = setup();
    await l.onCheckDecided(evt('v', { teacherId: 'teacher', verifiedTypes: ['ID_DOCUMENT'], decided: { type: 'ID_DOCUMENT', decision: 'APPROVE' } }));
    await l.onCheckDecided(evt('v', { teacherId: 'teacher', verifiedTypes: ['ID_DOCUMENT', 'DEGREE', 'TRCN'], decided: { type: 'TRCN', decision: 'APPROVE' } }));
    await l.onCheckDecided(evt('v', { teacherId: 'teacher', verifiedTypes: [], decided: { type: 'DEGREE', decision: 'REJECT' } }));
    expect(calls.map((c) => c.kind)).toEqual(['CHECK_APPROVED', 'BADGE_EARNED', 'CHECK_REJECTED']);
  });

  it('moderation: reporters hear it was reviewed; owners hear it was hidden or shown again', async () => {
    const { calls, l } = setup();
    const base = { targetId: 'j1', label: 'SSS Maths at Bright Future', subjectUserId: null, subjectSchoolId: 'school-1' };
    await l.onModerationDecided(evt('moderation.decided', { ...base, targetType: 'JOB', action: 'HIDE', reviewedReporterIds: ['r1', 'r2'], becameHidden: true, becameVisible: false }) as never);
    expect(calls).toEqual([
      expect.objectContaining({ kind: 'REPORT_REVIEWED', to: ['r1', 'r2'] }),
      expect.objectContaining({ kind: 'CONTENT_HIDDEN', to: ['owner', 'recruiter'], data: expect.objectContaining({ itemKind: 'job', automatic: false }) }),
    ]);
    calls.length = 0;
    await l.onModerationDecided(evt('moderation.decided', { ...base, targetType: 'TEACHER', targetId: 't1', subjectUserId: 't1', subjectSchoolId: null, action: 'AUTO_HIDE', reviewedReporterIds: [], becameHidden: true, becameVisible: false }) as never);
    await l.onModerationDecided(evt('moderation.decided', { ...base, targetType: 'MESSAGE', subjectUserId: 'sender', action: 'RESTORE', reviewedReporterIds: [], becameHidden: false, becameVisible: true }) as never);
    await l.onModerationDecided(evt('moderation.decided', { ...base, targetType: 'MESSAGE', subjectUserId: null, subjectSchoolId: null, action: 'HIDE', reviewedReporterIds: [], becameHidden: true, becameVisible: false }) as never);
    await l.onModerationDecided(evt('moderation.decided', { ...base, targetType: 'JOB', subjectSchoolId: null, action: 'HIDE', reviewedReporterIds: [], becameHidden: true, becameVisible: false }) as never);
    await l.onModerationDecided(evt('moderation.decided', { ...base, targetType: 'JOB', action: 'REINSTATE', reviewedReporterIds: [], becameHidden: false, becameVisible: false }) as never);
    expect(calls.map((c) => [c.kind, c.to.join(), c.data.automatic])).toEqual([
      ['CONTENT_HIDDEN', 't1', true], ['CONTENT_RESTORED', 'sender', false], ['CONTENT_HIDDEN', '', false], ['CONTENT_HIDDEN', '', false],
    ]);
  });
});
