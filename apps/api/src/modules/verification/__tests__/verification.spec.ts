import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, type CheckType } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import type { CheckRecord } from '../verification.types';
import { DecideCheckUseCase, GetCheckForReviewUseCase, ReviewQueueUseCase, SchoolReviewUseCases } from '../use-cases/review.use-cases';
import { MyVerificationUseCase, SubmitCheckUseCase } from '../use-cases/teacher-checks.use-cases';

class FakeChecks {
  rows: (CheckRecord & { reviewedBy?: string })[] = [];
  views: string[] = [];
  private n = 0;
  async listForTeacher(t: string) { return this.rows.filter((r) => r.teacherId === t); }
  async findById(id: string) { return this.rows.find((r) => r.id === id) ?? null; }
  async findOne(t: string, type: CheckType) { return this.rows.find((r) => r.teacherId === t && r.type === type) ?? null; }
  async submit(teacherId: string, type: CheckType, evidenceAssetId: string, documentNumber: string | null, at: Date) {
    const r = await this.findOne(teacherId, type);
    const fields = { status: 'IN_REVIEW' as const, evidenceAssetId, documentNumber, submittedAt: at, reviewedAt: null, rejectionReason: null };
    if (r) Object.assign(r, fields); else this.rows.push({ id: `c${++this.n}`, teacherId, type, ...fields });
  }
  async listInReview() { return this.rows.filter((r) => r.status === 'IN_REVIEW'); }
  async decide(id: string, status: 'VERIFIED' | 'REJECTED', by: string, reason: string | null, at: Date) {
    const r = this.rows.find((x) => x.id === id);
    if (!r || r.status !== 'IN_REVIEW') return false;
    Object.assign(r, { status, reviewedBy: by, rejectionReason: reason, reviewedAt: at });
    return true;
  }
  async logView(checkId: string, viewer: string) { this.views.push(`${checkId}:${viewer}`); }
}

const teachers = {
  hasProfile: true,
  async applyReadiness() { return { hasProfile: this.hasProfile, subjectCount: 1, hasLocation: true }; },
  async getSummary() { return { badgeTier: 'NEW' }; },
  async candidateCards(ids: string[]) { return new Map(ids.map((id) => [id, { fullName: `Name ${id}`, slug: id, photoUrl: null }])); },
};
const media = {
  released: [] as string[],
  async requireUsable(id: string) { if (!id.startsWith('a')) throw new AppError(ErrorCode.UPLOAD_INVALID, 422, 'no'); },
  async resolve(ids: (string | null)[]) { return new Map(ids.filter(Boolean).map((id) => [id!, { url: `https://files/${id}`, mime: 'application/pdf' }])); },
  async release(id: string) { this.released.push(id); },
};
const schools = {
  status: 'PENDING',
  async pendingVerification() { return []; },
  async reviewView(id: string) { return id === 'school-1' ? { id } : null; },
  async roleOf(userId: string) { return userId === 'owner' ? 'OWNER' : null; },
  async decideVerification() { if (this.status !== 'PENDING') return false; this.status = 'VERIFIED'; return true; },
};
const events = { published: [] as { name: string; payload: { verifiedTypes: string[] } }[], async publish(e: never) { this.published.push(e); } };
const uow = { run: <T,>(fn: () => Promise<T>) => fn() };
const clock = { now: () => new Date('2027-01-10T09:00:00Z') };
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('verification', () => {
  let checks: FakeChecks, submit: SubmitCheckUseCase, decide: DecideCheckUseCase, view: GetCheckForReviewUseCase, queue: ReviewQueueUseCase, school: SchoolReviewUseCases;
  beforeEach(() => {
    checks = new FakeChecks(); events.published = []; media.released = []; teachers.hasProfile = true; schools.status = 'PENDING';
    const mine = new MyVerificationUseCase(checks as never, teachers as never);
    submit = new SubmitCheckUseCase(checks as never, teachers as never, media as never, mine, uow as never, clock as never);
    decide = new DecideCheckUseCase(checks as never, events as never, uow as never, clock as never);
    view = new GetCheckForReviewUseCase(checks as never, teachers as never, media as never);
    queue = new ReviewQueueUseCase(checks as never, teachers as never, schools as never);
    school = new SchoolReviewUseCases(schools as never);
  });

  it('a teacher submits documents; they wait in the review queue', async () => {
    const out = await submit.execute('t1', { type: 'ID_DOCUMENT', assetId: 'a-id' });
    expect(out.checks).toEqual([expect.objectContaining({ type: 'ID_DOCUMENT', status: 'IN_REVIEW' })]);
    expect((await queue.execute()).teacherChecks).toEqual([expect.objectContaining({ type: 'ID_DOCUMENT', teacher: { fullName: 'Name t1', slug: 't1' } })]);
  });

  it('needs a profile and a valid upload', async () => {
    teachers.hasProfile = false;
    expect(await codeOf(submit.execute('t1', { type: 'DEGREE', assetId: 'a-1' }))).toBe(ErrorCode.PROFILE_INCOMPLETE);
    teachers.hasProfile = true;
    expect(await codeOf(submit.execute('t1', { type: 'DEGREE', assetId: 'not-mine' }))).toBe(ErrorCode.UPLOAD_INVALID);
  });

  it('opening a document is logged; reviewers cannot review themselves', async () => {
    await submit.execute('t1', { type: 'TRCN', assetId: 'a-trcn', documentNumber: 'TRCN/123' });
    const id = checks.rows[0]!.id;
    const r = await view.execute('admin', id);
    expect(r).toMatchObject({ documentUrl: 'https://files/a-trcn', documentNumber: 'TRCN/123' });
    expect(checks.views).toEqual([`${id}:admin`]);
    expect(await codeOf(view.execute('t1', id))).toBe(ErrorCode.FORBIDDEN);
    expect(await codeOf(decide.execute('t1', id, { decision: 'APPROVE' }))).toBe(ErrorCode.FORBIDDEN);
  });

  it('approval publishes all verified types; a second decision is refused', async () => {
    await submit.execute('t1', { type: 'ID_DOCUMENT', assetId: 'a-1' });
    await submit.execute('t1', { type: 'DEGREE', assetId: 'a-2' });
    await decide.execute('admin', checks.rows[0]!.id, { decision: 'APPROVE' });
    await decide.execute('admin', checks.rows[1]!.id, { decision: 'APPROVE' });
    expect(events.published.at(-1)!.payload.verifiedTypes.sort()).toEqual(['DEGREE', 'ID_DOCUMENT']);
    expect(await codeOf(decide.execute('admin', checks.rows[0]!.id, { decision: 'REJECT', reason: 'Blurry photo' }))).toBe(ErrorCode.NOT_AWAITING_REVIEW);
    expect(await codeOf(submit.execute('t1', { type: 'ID_DOCUMENT', assetId: 'a-9' }))).toBe(ErrorCode.ALREADY_VERIFIED);
  });

  it('rejected: the teacher sees why and can re-upload; the old file is deleted', async () => {
    await submit.execute('t1', { type: 'DEGREE', assetId: 'a-old' });
    await decide.execute('admin', checks.rows[0]!.id, { decision: 'REJECT', reason: 'The name is cut off' });
    const mine = await new MyVerificationUseCase(checks as never, teachers as never).execute('t1');
    expect(mine.checks[0]).toMatchObject({ status: 'REJECTED', rejectionReason: 'The name is cut off' });
    const again = await submit.execute('t1', { type: 'DEGREE', assetId: 'a-new' });
    expect(again.checks[0]).toMatchObject({ status: 'IN_REVIEW', rejectionReason: null });
    expect(media.released).toEqual(['a-old']);
  });

  it('schools: decided once; members of the school cannot approve it', async () => {
    expect(await codeOf(school.decide('owner', 'school-1', { decision: 'APPROVE' }))).toBe(ErrorCode.FORBIDDEN);
    await school.decide('admin', 'school-1', { decision: 'APPROVE' });
    expect(await codeOf(school.decide('admin', 'school-1', { decision: 'APPROVE' }))).toBe(ErrorCode.NOT_AWAITING_REVIEW);
    expect(await codeOf(school.view('nope'))).toBe(ErrorCode.CHECK_NOT_FOUND);
  });
});
