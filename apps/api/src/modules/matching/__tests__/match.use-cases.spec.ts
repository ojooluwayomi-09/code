import { describe, expect, it } from 'vitest';
import { ErrorCode, LGA_CENTRES, type SchoolMemberRole } from '@r2t/contracts';
import type { MatchJob, MatchTeacher } from '@r2t/domain';
import { AppError } from '../../../core/http/app-error';
import { JobsForTeacherUseCase, SuggestTeachersUseCase } from '../use-cases/match.use-cases';

const at = (lga: string) => LGA_CENTRES.LA![lga]!;
const jobMatch = (lga: string): MatchJob => ({
  subjectCode: 'MATHEMATICS', levels: ['SSS'], curricula: ['NIGERIAN'], salary: { minKobo: 18_000_000, maxKobo: 25_000_000 }, minYearsExperience: null, location: at(lga),
});
const teacherMatch = (lga: string, years = 5): MatchTeacher => ({
  subjects: [{ subjectCode: 'MATHEMATICS', levels: ['SSS'], yearsExperience: years }], curricula: ['NIGERIAN'],
  salary: null, maxCommuteKm: 12, yearsExperience: years, location: at(lga), badgeTier: 'NEW', strengthPercent: 60,
});
const card = (id: string) => ({ slug: id, fullName: id, headline: null, photoUrl: null, badgeTier: 'NEW' as const, strengthPercent: 60, yearsExperience: 5, area: null });

const OPEN = [
  { id: 'near', schoolId: 's1', match: jobMatch('Surulere'), publicJob: { slug: 'near' } },
  { id: 'far', schoolId: 's1', match: jobMatch('Epe'), publicJob: { slug: 'far' } },
  { id: 'applied', schoolId: 's1', match: jobMatch('Surulere'), publicJob: { slug: 'applied' } },
  { id: 'mid', schoolId: 's1', match: jobMatch('Ikeja'), publicJob: { slug: 'mid' } },
];
const ready = { hasProfile: true, subjectCount: 1, hasLocation: true };
const roles: Record<string, SchoolMemberRole> = { owner: 'OWNER' };

const make = (opts: { readiness?: typeof ready; status?: string } = {}) => {
  const teachers = {
    async applyReadiness() { return opts.readiness ?? ready; },
    async matchInputs() { return teacherMatch('Surulere'); },
    async discoverable() {
      return [
        { userId: 'close-senior', match: teacherMatch('Surulere', 8), card: card('close-senior') },
        { userId: 'close-junior', match: teacherMatch('Mushin', 1), card: card('close-junior') },
        { userId: 'too-far', match: teacherMatch('Badagry'), card: card('too-far') },
        { userId: 'already-applied', match: teacherMatch('Surulere'), card: card('already-applied') },
      ];
    },
  };
  const jobs = {
    async openForMatching() { return OPEN; },
    async matchInputs(id: string) { return id === 'job-1' ? { ...jobMatch('Surulere'), schoolId: 's1', status: opts.status ?? 'OPEN' } : null; },
  };
  const applications = {
    async appliedJobIds() { return new Set(['applied']); },
    async applicantIds() { return new Set(['already-applied']); },
  };
  const schools = { async roleOf(userId: string, schoolId: string) { return schoolId === 's1' ? roles[userId] ?? null : null; } };
  return {
    forTeacher: new JobsForTeacherUseCase(teachers as never, jobs as never, applications as never),
    suggest: new SuggestTeachersUseCase(jobs as never, schools as never, teachers as never, applications as never),
  };
};
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('matching', () => {
  it('jobs for a teacher: in reach, not yet applied, closest first', async () => {
    const r = await make().forTeacher.execute('t1');
    expect(r.missing).toEqual([]);
    expect(r.items.map((i) => i.job.slug)).toEqual(['near', 'mid']);
    expect(r.items[0]!.reasons).toContainEqual({ kind: 'DISTANCE', km: 0 });
  });

  it('tells a teacher what their profile needs before matching can work', async () => {
    const r = await make({ readiness: { hasProfile: true, subjectCount: 0, hasLocation: false } }).forTeacher.execute('t1');
    expect(r).toEqual({ items: [], missing: ['SUBJECTS', 'LOCATION'] });
  });

  it('suggested teachers: fit and in reach, minus applicants, best first', async () => {
    const r = await make().suggest.execute('owner', 'job-1');
    expect(r.map((s) => s.teacher.slug)).toEqual(['close-senior', 'close-junior']);
    expect(r[0]!.score).toBeGreaterThan(r[1]!.score);
  });

  it('only the job\'s school team can see suggestions; none once the job is filled', async () => {
    expect(await codeOf(make().suggest.execute('stranger', 'job-1'))).toBe(ErrorCode.JOB_NOT_FOUND);
    expect(await codeOf(make().suggest.execute('owner', 'nope'))).toBe(ErrorCode.JOB_NOT_FOUND);
    expect(await make({ status: 'FILLED' }).suggest.execute('owner', 'job-1')).toEqual([]);
  });
});
