import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, type ViewTarget } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import { MyProfileViewsUseCase, RecordViewUseCase, SchoolJobViewsUseCase } from '../use-cases/views.use-cases';

type Row = { target: ViewTarget; targetId: string; viewerKey: string; viewerSchoolId: string | null; day: string };
class FakeViews {
  rows: Row[] = [];
  async record(v: Row) {
    if (!this.rows.some((r) => r.target === v.target && r.targetId === v.targetId && r.viewerKey === v.viewerKey && r.day === v.day)) this.rows.push(v);
  }
  async countSince(target: ViewTarget, id: string, since: string) { return this.rows.filter((r) => r.target === target && r.targetId === id && r.day >= since).length; }
  async distinctSchoolsSince(id: string, since: string) {
    return new Set(this.rows.filter((r) => r.target === 'TEACHER' && r.targetId === id && r.viewerSchoolId && r.day >= since).map((r) => r.viewerSchoolId)).size;
  }
  async jobCounts(ids: string[], since: string) {
    return Object.fromEntries(ids.map((id) => [id, {
      total: this.rows.filter((r) => r.targetId === id).length,
      last7Days: this.rows.filter((r) => r.targetId === id && r.day >= since).length,
    }]));
  }
}

const teachers = { async idBySlug(slug: string) { return slug === 'amara' ? 'teacher-1' : null; } };
const jobs = {
  async summaryBySlug(slug: string) { return slug === 'maths-job' ? { id: 'job-1', schoolId: 'school-1' } : null; },
  async idsForSchool() { return ['job-1']; },
};
const memberships: Record<string, string[]> = { recruiter: ['school-1'], otherSchool: ['school-2'], anotherSchool: ['school-3'] };
const schools = {
  async schoolIdsOf(userId: string) { return memberships[userId] ?? []; },
  async roleOf(userId: string, schoolId: string) { return memberships[userId]?.includes(schoolId) ? 'OWNER' : null; },
};
let now = new Date('2027-01-10T09:00:00Z');
const clock = { now: () => now };
const KEY = 'a'.repeat(32);

describe('view counters', () => {
  let views: FakeViews, record: RecordViewUseCase, mine: MyProfileViewsUseCase, jobViews: SchoolJobViewsUseCase;
  beforeEach(() => {
    views = new FakeViews();
    now = new Date('2027-01-10T09:00:00Z');
    record = new RecordViewUseCase(views as never, teachers as never, jobs as never, schools as never, clock as never);
    mine = new MyProfileViewsUseCase(views as never, clock as never);
    jobViews = new SchoolJobViewsUseCase(views as never, schools as never, jobs as never, clock as never);
  });
  const view = (who: string | null, target: ViewTarget, slug: string, key = KEY) => record.execute(who, { target, slug, visitorKey: key });

  it('counts each viewer once a day, and counts schools separately', async () => {
    await view(null, 'TEACHER', 'amara');
    await view(null, 'TEACHER', 'amara'); // same visitor, same day
    await view(null, 'TEACHER', 'amara', 'b'.repeat(32));
    await view('otherSchool', 'TEACHER', 'amara');
    await view('anotherSchool', 'TEACHER', 'amara');
    expect(await mine.execute('teacher-1')).toEqual({ last7Days: 4, last30Days: 4, schoolsLast30Days: 2 });
  });

  it("ignores own-profile views, own-school job views and unknown pages", async () => {
    await view('teacher-1', 'TEACHER', 'amara');
    await view('recruiter', 'JOB', 'maths-job');
    await view(null, 'TEACHER', 'hidden-or-missing');
    await view(null, 'JOB', 'no-such-job');
    expect(views.rows).toEqual([]);
  });

  it('windows: 7 and 30 days in Lagos time', async () => {
    await view(null, 'TEACHER', 'amara');
    now = new Date('2027-01-20T09:00:00Z');
    expect(await mine.execute('teacher-1')).toEqual({ last7Days: 0, last30Days: 1, schoolsLast30Days: 0 });
  });

  it("job views go to the school's team only", async () => {
    await view(null, 'JOB', 'maths-job');
    await view('otherSchool', 'JOB', 'maths-job');
    expect(await jobViews.execute('recruiter', 'school-1')).toEqual({ stats: { 'job-1': { total: 2, last7Days: 2 } } });
    const err = (await jobViews.execute('otherSchool', 'school-1').catch((e: unknown) => e)) as AppError;
    expect(err.code).toBe(ErrorCode.SCHOOL_NOT_FOUND);
  });
});
