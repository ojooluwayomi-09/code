import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, type ApplicationStatus, type SchoolMemberRole, type SystemReason } from '@r2t/contracts';
import type { PipelineActor } from '@r2t/domain';
import { AppError } from '../../../core/http/app-error';
import type { ApplicationRecord } from '../applications.types';
import { JobClosedListener } from '../listeners/job-closed.listener';
import { ApplicationAccess } from '../use-cases/access';
import { AddNoteUseCase, GetCandidateUseCase, ListCandidatesUseCase } from '../use-cases/school.use-cases';
import { ApplyUseCase, ListMyApplicationsUseCase } from '../use-cases/teacher.use-cases';
import { TransitionApplicationUseCase } from '../use-cases/transition.use-case';

class FakeApplications {
  rows = new Map<string, ApplicationRecord>();
  notes: { id: string; applicationId: string; authorUserId: string; body: string; createdAt: Date }[] = [];
  private n = 0;
  async create(d: { jobId: string; schoolId: string; teacherId: string; coverNote: string | null }) {
    const now = new Date();
    const r: ApplicationRecord = { id: `app-${++this.n}`, ...d, status: 'APPLIED', createdAt: now, updatedAt: now, noteCount: 0,
      timeline: [{ from: null, to: 'APPLIED', actor: 'TEACHER', reason: null, at: now }] };
    this.rows.set(r.id, r);
    return r;
  }
  async findById(id: string) { const r = this.rows.get(id); return r ? { ...r, timeline: [...r.timeline] } : null; }
  async exists(jobId: string, teacherId: string) { return [...this.rows.values()].some((r) => r.jobId === jobId && r.teacherId === teacherId); }
  async listForTeacher(t: string) { return [...this.rows.values()].filter((r) => r.teacherId === t); }
  async listForJob(j: string) { return [...this.rows.values()].filter((r) => r.jobId === j); }
  async openIdsForJob(j: string) {
    return [...this.rows.values()].filter((r) => r.jobId === j && ['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFER'].includes(r.status)).map((r) => r.id);
  }
  async move(id: string, from: ApplicationStatus, to: ApplicationStatus, actor: PipelineActor, _u: string | null, reason: SystemReason | null = null) {
    const r = this.rows.get(id);
    if (!r || r.status !== from) return false;
    r.status = to;
    r.timeline.push({ from, to, actor, reason, at: new Date() });
    return true;
  }
  async addNote(applicationId: string, authorUserId: string, body: string) {
    this.notes.push({ id: `n${this.notes.length}`, applicationId, authorUserId, body, createdAt: new Date() });
    this.rows.get(applicationId)!.noteCount++;
  }
  async listNotes(applicationId: string) { return this.notes.filter((n) => n.applicationId === applicationId); }
}

const JOB = { id: 'job-1', schoolId: 'school-1', slug: 'maths-surulere-ab12', title: 'SSS Maths Teacher', subjectCode: 'MATHEMATICS', levels: ['SSS'],
  lga: 'Surulere', salary: { minKobo: 1, maxKobo: 2 }, status: 'OPEN', acceptingApplications: true };
const jobs = {
  accepting: true,
  async summaryBySlug(slug: string) { return slug === JOB.slug ? { ...JOB, acceptingApplications: this.accepting } : null; },
  async summary(id: string) { return id === JOB.id ? JOB : null; },
  async summaries(ids: string[]) { return new Map(ids.filter((i) => i === JOB.id).map((i) => [i, JOB])); },
};
const roles: Record<string, SchoolMemberRole> = { owner: 'OWNER', recruiter: 'RECRUITER' };
const schools = {
  async roleOf(userId: string, schoolId: string) { return schoolId === 'school-1' ? roles[userId] ?? null : null; },
  async publicSummaries(ids: string[]) { return new Map(ids.map((id) => [id, { id, name: 'Bright Future College', slug: 'bf', verificationStatus: 'VERIFIED' as const }])); },
};
const ready = { hasProfile: true, subjectCount: 1, hasLocation: true };
const teachers = {
  readiness: { ...ready } as typeof ready,
  async applyReadiness() { return this.readiness; },
  async candidateCards(ids: string[]) {
    return new Map(ids.map((id) => [id, { slug: id, fullName: 'Amara Okafor', headline: null, photoUrl: null, badgeTier: 'NEW' as const, strengthPercent: 70, yearsExperience: 6, area: null }]));
  },
  async profileForApplication(id: string) { return { slug: id, fullName: 'Amara Okafor', salary: { minKobo: 1, maxKobo: 2 } } as never; },
};
const identity = {
  unverified: new Set<string>(),
  async getUserSummary(id: string) { return { id, phone: '+2348031234567', roles: [], isActive: true }; },
  async requireVerified(id: string) { if (this.unverified.has(id)) throw new AppError(ErrorCode.VERIFICATION_REQUIRED, 403, 'verify'); },
};
const events = { published: [] as { name: string; payload: Record<string, unknown> }[], async publish(e: { name: string; payload: Record<string, unknown> }) { this.published.push(e); } };
const uow = { run: <T,>(fn: () => Promise<T>) => fn() };
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('applications', () => {
  let repo: FakeApplications;
  let apply: ApplyUseCase, mine: ListMyApplicationsUseCase, list: ListCandidatesUseCase, detail: GetCandidateUseCase;
  let move: TransitionApplicationUseCase, note: AddNoteUseCase, closed: JobClosedListener;

  beforeEach(() => {
    repo = new FakeApplications();
    events.published = [];
    jobs.accepting = true;
    teachers.readiness = { ...ready };
    const access = new ApplicationAccess(schools as never, repo as never);
    apply = new ApplyUseCase(repo as never, jobs as never, schools as never, teachers as never, events as never, uow as never, identity as never);
    mine = new ListMyApplicationsUseCase(repo as never, jobs as never, schools as never);
    list = new ListCandidatesUseCase(access, repo as never, jobs as never, teachers as never);
    detail = new GetCandidateUseCase(access, repo as never, jobs as never, teachers as never, identity as never, events as never, uow as never);
    move = new TransitionApplicationUseCase(access, repo as never, events as never, uow as never);
    note = new AddNoteUseCase(access, repo as never);
    closed = new JobClosedListener(repo as never, events as never, uow as never);
  });

  const applyAsTeacher = (t = 'teacher-1') => apply.execute(t, { jobSlug: JOB.slug, coverNote: 'I would love to join.' });

  it('a teacher applies once; the tracker shows it with withdraw as the only action', async () => {
    const a = await applyAsTeacher();
    expect(a).toMatchObject({ status: 'APPLIED', job: { title: 'SSS Maths Teacher', schoolName: 'Bright Future College' }, nextActions: ['WITHDRAWN'] });
    expect(events.published.map((e) => e.name)).toEqual(['applications.submitted']);
    expect(await codeOf(applyAsTeacher())).toBe(ErrorCode.ALREADY_APPLIED);
    expect(await mine.execute('teacher-1')).toHaveLength(1);
  });

  it('needs a verified email and phone to apply', async () => {
    identity.unverified.add('teacher-9');
    expect(await codeOf(applyAsTeacher('teacher-9'))).toBe(ErrorCode.VERIFICATION_REQUIRED);
  });

  it("can't apply to a closed job or with an unfinished profile", async () => {
    jobs.accepting = false;
    expect(await codeOf(applyAsTeacher())).toBe(ErrorCode.JOB_NOT_ACCEPTING);
    jobs.accepting = true;
    teachers.readiness = { hasProfile: true, subjectCount: 0, hasLocation: true };
    const err = (await applyAsTeacher().catch((e: unknown) => e)) as AppError;
    expect(err.code).toBe(ErrorCode.PROFILE_INCOMPLETE);
  });

  it('opening a new application marks it Viewed; contact appears only from interview', async () => {
    const a = await applyAsTeacher();
    const d1 = await detail.execute('recruiter', a.id);
    expect(d1.status).toBe('VIEWED');
    expect(d1.contactPhone).toBeNull();
    expect(d1.nextActions.sort()).toEqual(['REJECTED', 'SHORTLISTED']);
    expect((await mine.execute('teacher-1'))[0]!.timeline.map((t) => t.status)).toEqual(['APPLIED', 'VIEWED']);

    await move.execute('owner', a.id, 'SHORTLISTED');
    await move.execute('owner', a.id, 'INTERVIEW');
    expect((await detail.execute('owner', a.id)).contactPhone).toBe('+2348031234567');
  });

  it('enforces who can make which move', async () => {
    const a = await applyAsTeacher();
    expect(await codeOf(move.execute('teacher-1', a.id, 'SHORTLISTED'))).toBe(ErrorCode.ILLEGAL_TRANSITION);
    expect(await codeOf(move.execute('owner', a.id, 'OFFER'))).toBe(ErrorCode.ILLEGAL_TRANSITION); // can't skip stages
    expect(await codeOf(move.execute('stranger', a.id, 'SHORTLISTED'))).toBe(ErrorCode.APPLICATION_NOT_FOUND);
    expect(await codeOf(detail.execute('stranger', a.id))).toBe(ErrorCode.APPLICATION_NOT_FOUND);
    expect(await codeOf(move.execute('teacher-2', a.id, 'WITHDRAWN'))).toBe(ErrorCode.APPLICATION_NOT_FOUND);
  });

  it('full hire: the teacher accepts the offer', async () => {
    const a = await applyAsTeacher();
    for (const to of ['SHORTLISTED', 'INTERVIEW', 'OFFER'] as const) await move.execute('owner', a.id, to);
    expect((await mine.execute('teacher-1'))[0]!.nextActions.sort()).toEqual(['HIRED', 'WITHDRAWN']);
    await move.execute('teacher-1', a.id, 'HIRED');
    expect((await mine.execute('teacher-1'))[0]).toMatchObject({ status: 'HIRED', nextActions: [] });
  });

  it('team notes are private to the school and counted on the list', async () => {
    const a = await applyAsTeacher();
    const notes = await note.execute('owner', a.id, 'Strong WAEC results');
    expect(notes).toEqual([expect.objectContaining({ body: 'Strong WAEC results', mine: true })]);
    expect((await list.execute('recruiter', 'job-1'))[0]!.noteCount).toBe(1);
    expect(await mine.execute('teacher-1')).not.toContainEqual(expect.objectContaining({ notes: expect.anything() }));
    expect(await codeOf(note.execute('stranger', a.id, 'x'))).toBe(ErrorCode.APPLICATION_NOT_FOUND);
  });

  it('when the job is filled, open applications are declined but the hire stays; running twice changes nothing', async () => {
    const hired = await applyAsTeacher('teacher-1');
    const waiting = await applyAsTeacher('teacher-2');
    const withdrawn = await applyAsTeacher('teacher-3');
    for (const to of ['SHORTLISTED', 'INTERVIEW', 'OFFER', 'HIRED'] as const) await move.execute('owner', hired.id, to);
    await move.execute('teacher-3', withdrawn.id, 'WITHDRAWN');

    const evt = { name: 'jobs.status_changed', version: 1, occurredAt: '', payload: { jobId: 'job-1', schoolId: 'school-1', from: 'OPEN', to: 'FILLED', actorUserId: 'owner' } } as const;
    await closed.onJobStatusChanged(evt as never);
    await closed.onJobStatusChanged(evt as never);

    expect(repo.rows.get(hired.id)!.status).toBe('HIRED');
    expect(repo.rows.get(withdrawn.id)!.status).toBe('WITHDRAWN');
    const declined = repo.rows.get(waiting.id)!;
    expect(declined.status).toBe('REJECTED');
    expect(declined.timeline.at(-1)).toMatchObject({ actor: 'SYSTEM', reason: 'JOB_FILLED' });
    expect(events.published.filter((e) => e.payload.to === 'REJECTED')).toHaveLength(1);
  });

  it('pausing a job declines nobody', async () => {
    const a = await applyAsTeacher();
    await closed.onJobStatusChanged({ payload: { jobId: 'job-1', to: 'PAUSED' } } as never);
    expect(repo.rows.get(a.id)!.status).toBe('APPLIED');
  });
});
