import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, SaveJobSchema, type JobStatus, type PublicJobsQuery, type SaveJob, type SaveJobRequest, type SchoolMemberRole } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import type { JobRecord } from '../jobs.types';
import {
  ChangeJobStatusUseCase, CreateJobUseCase, JobAccess, ListSchoolJobsUseCase, UpdateJobUseCase,
} from '../use-cases/manage-jobs.use-cases';
import { GetPublicJobUseCase, GetSalaryBenchmarkUseCase, ListPublicJobsUseCase } from '../use-cases/public-jobs.use-cases';

class FakeJobs {
  rows = new Map<string, JobRecord>();
  private n = 0;
  async create(schoolId: string, _by: string, slug: string, d: SaveJob) {
    const now = new Date();
    const r: JobRecord = {
      id: `job-${++this.n}`, schoolId, slug, title: d.title, subjectCode: d.subjectCode as JobRecord['subjectCode'], levels: d.levels, curricula: d.curricula,
      employmentType: d.employmentType, salaryMinKobo: d.salary.minKobo, salaryMaxKobo: d.salary.maxKobo, description: d.description,
      requirements: d.requirements ?? null, minYearsExperience: d.minYearsExperience ?? null, stateCode: d.location.stateCode, lga: d.location.lga,
      startDate: d.startDate ?? null, closesAt: d.closesAt ?? null, status: 'DRAFT', postedAt: null, hiddenByModerationAt: null, createdAt: now, updatedAt: now,
    };
    this.rows.set(r.id, r);
    return r;
  }
  async update(id: string, d: SaveJob) { const r = { ...this.rows.get(id)!, title: d.title, closesAt: d.closesAt ?? null }; this.rows.set(id, r); return r; }
  async setStatus(id: string, status: JobStatus, postedAt?: Date) {
    const r = { ...this.rows.get(id)!, status, ...(postedAt ? { postedAt } : {}) }; this.rows.set(id, r); return r;
  }
  async findById(id: string) { return this.rows.get(id) ?? null; }
  async findPublishedBySlug(slug: string) { return [...this.rows.values()].find((r) => r.slug === slug && r.status !== 'DRAFT') ?? null; }
  async listForSchool(schoolId: string) { return [...this.rows.values()].filter((r) => r.schoolId === schoolId); }
  async slugExists(slug: string) { return [...this.rows.values()].some((r) => r.slug === slug); }
  async listOpen(_q: PublicJobsQuery, today: string) {
    return { items: [...this.rows.values()].filter((r) => r.status === 'OPEN' && (!r.closesAt || r.closesAt >= today)), nextCursor: null };
  }
  samples: number[] = [];
  async salaryMidpoints() { return this.samples; }
}

const roles: Record<string, SchoolMemberRole> = { owner: 'OWNER', recruiter: 'RECRUITER' };
const schools = {
  async roleOf(userId: string, schoolId: string) { return schoolId === 'school-1' ? roles[userId] ?? null : null; },
  async publicSummaries(ids: string[]) {
    return new Map(ids.map((id) => [id, { id, name: 'Bright Future College', slug: 'bright-future', verificationStatus: 'VERIFIED' as const }]));
  },
};
const events = { published: [] as { name: string; payload: unknown }[], async publish(e: { name: string; payload: unknown }) { this.published.push(e); } };
let now = new Date('2027-01-05T09:00:00Z');
const clock = { now: () => now };
const uow = { run: <T,>(fn: () => Promise<T>) => fn() };
const identity = {
  unverified: new Set<string>(),
  async requireVerified(id: string) { if (this.unverified.has(id)) throw new AppError(ErrorCode.VERIFICATION_REQUIRED, 403, 'verify'); },
};

const JOB: SaveJobRequest = {
  title: 'SSS Mathematics Teacher',
  subjectCode: 'MATHEMATICS',
  levels: ['SSS'],
  curricula: ['NIGERIAN', 'BRITISH'],
  employmentType: 'FULL_TIME',
  salary: { minKobo: 18_000_000, maxKobo: 25_000_000 },
  description: 'Teach SSS1–SSS3 Mathematics and prepare students for WAEC and IGCSE exams.',
  location: { stateCode: 'LA', lga: 'Surulere' },
};
const parse = (j: SaveJobRequest) => SaveJobSchema.parse(j);
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('jobs', () => {
  let repo: FakeJobs;
  let create: CreateJobUseCase, update: UpdateJobUseCase, status: ChangeJobStatusUseCase, list: ListSchoolJobsUseCase;
  let board: ListPublicJobsUseCase, page: GetPublicJobUseCase, salary: GetSalaryBenchmarkUseCase;

  beforeEach(() => {
    repo = new FakeJobs();
    events.published = [];
    now = new Date('2027-01-05T09:00:00Z');
    const access = new JobAccess(schools as never, repo as never);
    create = new CreateJobUseCase(access, repo as never);
    update = new UpdateJobUseCase(access, repo as never, clock as never);
    status = new ChangeJobStatusUseCase(access, repo as never, events as never, clock as never, uow as never, identity as never);
    list = new ListSchoolJobsUseCase(access, repo as never);
    board = new ListPublicJobsUseCase(repo as never, schools as never, clock as never);
    page = new GetPublicJobUseCase(repo as never, schools as never, clock as never);
    salary = new GetSalaryBenchmarkUseCase(repo as never, clock as never);
  });

  it('recruiters can post; a new job is a private draft with a readable slug', async () => {
    const job = await create.execute('recruiter', 'school-1', parse(JOB));
    expect(job.status).toBe('DRAFT');
    expect(job.slug).toMatch(/^sss-mathematics-teacher-surulere-[0-9a-f]{4}$/);
    expect(await codeOf(page.execute(job.slug))).toBe(ErrorCode.JOB_NOT_FOUND);
    expect((await board.execute({ limit: 20 })).items).toHaveLength(0);
  });

  it("outsiders can't see or post a school's jobs", async () => {
    expect(await codeOf(create.execute('stranger', 'school-1', parse(JOB)))).toBe(ErrorCode.JOB_NOT_FOUND);
    expect(await codeOf(list.execute('stranger', 'school-1'))).toBe(ErrorCode.JOB_NOT_FOUND);
  });

  it('publishing lists the job publicly, sets postedAt once and announces the change', async () => {
    const job = await create.execute('owner', 'school-1', parse(JOB));
    const open = await status.execute('owner', job.id, { status: 'OPEN' });
    expect(open.postedAt).toBe('2027-01-05T09:00:00.000Z');
    const pub = await page.execute(job.slug);
    expect(pub.acceptingApplications).toBe(true);
    expect(pub.school).toMatchObject({ name: 'Bright Future College', verified: true });
    expect(pub).not.toHaveProperty('addressLine');
    expect((await board.execute({ limit: 20 })).items).toHaveLength(1);
    expect(events.published).toEqual([expect.objectContaining({ name: 'jobs.status_changed', payload: expect.objectContaining({ from: 'DRAFT', to: 'OPEN' }) })]);

    now = new Date('2027-02-01T09:00:00Z');
    await status.execute('owner', job.id, { status: 'PAUSED' });
    const reopened = await status.execute('owner', job.id, { status: 'OPEN' });
    expect(reopened.postedAt).toBe('2027-01-05T09:00:00.000Z');
  });

  it('closed/filled jobs keep their page but stop accepting applications; FILLED is final', async () => {
    const job = await create.execute('owner', 'school-1', parse(JOB));
    await status.execute('owner', job.id, { status: 'OPEN' });
    await status.execute('owner', job.id, { status: 'FILLED' });
    expect((await page.execute(job.slug)).acceptingApplications).toBe(false);
    expect((await board.execute({ limit: 20 })).items).toHaveLength(0);
    expect(await codeOf(status.execute('owner', job.id, { status: 'OPEN' }))).toBe(ErrorCode.ILLEGAL_TRANSITION);
    expect(await codeOf(update.execute('owner', job.id, parse(JOB)))).toBe(ErrorCode.ILLEGAL_TRANSITION);
  });

  it('publishing needs a verified email and phone', async () => {
    const job = await create.execute('owner', 'school-1', parse(JOB));
    identity.unverified.add('owner');
    expect(await codeOf(status.execute('owner', job.id, { status: 'OPEN' }))).toBe(ErrorCode.VERIFICATION_REQUIRED);
    identity.unverified.clear();
  });

  it("won't open a job whose closing date has passed", async () => {
    const job = await create.execute('owner', 'school-1', parse({ ...JOB, closesAt: '2027-01-04' }));
    expect(await codeOf(status.execute('owner', job.id, { status: 'OPEN' }))).toBe(ErrorCode.JOB_INCOMPLETE);
  });

  it('jobs past their closing date drop off the board (WAT calendar day)', async () => {
    const job = await create.execute('owner', 'school-1', parse({ ...JOB, closesAt: '2027-01-05' }));
    await status.execute('owner', job.id, { status: 'OPEN' });
    now = new Date('2027-01-05T22:30:00Z'); // 23:30 in Lagos: still the 5th
    expect((await board.execute({ limit: 20 })).items).toHaveLength(1);
    now = new Date('2027-01-05T23:30:00Z'); // 00:30 on the 6th in Lagos
    expect((await board.execute({ limit: 20 })).items).toHaveLength(0);
    expect((await page.execute(job.slug)).acceptingApplications).toBe(false);
  });

  it('salary guidance starts as an estimate and switches to platform data', async () => {
    const est = await salary.execute({ subjectCode: 'MATHEMATICS', level: 'SSS', stateCode: 'LA' });
    expect(est.source).toBe('ESTIMATE');
    expect(est.p25Kobo).toBeLessThan(est.p50Kobo);
    expect(est.p50Kobo).toBeLessThan(est.p75Kobo);
    repo.samples = [15, 16, 18, 20, 22].map((k) => k * 1_000_000);
    const real = await salary.execute({ subjectCode: 'MATHEMATICS', level: 'SSS', stateCode: 'LA' });
    expect(real).toMatchObject({ source: 'PLATFORM', sampleSize: 5, p50Kobo: 18_000_000 });
  });

  it('rejects a salary range that is upside down', () => {
    expect(() => parse({ ...JOB, salary: { minKobo: 30_000_000, maxKobo: 20_000_000 } })).toThrow();
  });
});
