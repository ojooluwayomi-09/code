import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, SaveSchoolSchema, type SaveSchool, type SchoolMemberRole, type SchoolVerificationStatus } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import type { MembershipRecord, SchoolRecord } from '../schools.types';
import {
  CreateSchoolUseCase, ListMySchoolsUseCase, RequestSchoolVerificationUseCase, UpdateSchoolUseCase,
} from '../use-cases/school.use-cases';

class FakeSchools {
  schools = new Map<string, SchoolRecord>();
  members: { schoolId: string; userId: string; role: SchoolMemberRole }[] = [];
  private record(id: string, slug: string, d: SaveSchool): SchoolRecord {
    return {
      id, slug, name: d.name, stateCode: d.location.stateCode, lga: d.location.lga, addressLine: d.addressLine,
      curricula: d.curricula, levels: d.levels, phone: d.phone ?? null, email: d.email ?? null, website: d.website ?? null,
      description: d.description ?? null, verificationStatus: 'UNVERIFIED', cacNumber: null, cacDocumentAssetId: null, verificationNote: null, verificationRequestedAt: null, createdAt: new Date(),
    };
  }
  async listForUser(userId: string): Promise<MembershipRecord[]> {
    return this.members.filter((m) => m.userId === userId).map((m) => ({ school: this.schools.get(m.schoolId)!, role: m.role }));
  }
  async findMembership(userId: string, schoolId: string) {
    const m = this.members.find((x) => x.userId === userId && x.schoolId === schoolId);
    return m ? { school: this.schools.get(schoolId)!, role: m.role } : null;
  }
  async slugExists(slug: string) { return [...this.schools.values()].some((s) => s.slug === slug); }
  async createWithOwner(userId: string, slug: string, d: SaveSchool) {
    const s = this.record(`s${this.schools.size}`, slug, d);
    this.schools.set(s.id, s);
    this.members.push({ schoolId: s.id, userId, role: 'OWNER' });
    return s;
  }
  async update(id: string, d: SaveSchool, status?: SchoolVerificationStatus) {
    const prev = this.schools.get(id)!;
    const s = { ...this.record(id, prev.slug, d), verificationStatus: status ?? prev.verificationStatus, cacNumber: prev.cacNumber, cacDocumentAssetId: prev.cacDocumentAssetId };
    this.schools.set(id, s);
    return s;
  }
  async markVerificationRequested(id: string, cacNumber: string, cacDocumentAssetId: string | null) {
    const s = { ...this.schools.get(id)!, cacNumber, cacDocumentAssetId, verificationStatus: 'PENDING' as const };
    this.schools.set(id, s);
    return s;
  }
}
const events = { async publish() {} };
const media = {
  async requireUsable(id: string) { if (!id.startsWith('a-')) throw new AppError(ErrorCode.UPLOAD_INVALID, 422, 'no'); },
  async release() {},
};
const clock = { now: () => new Date('2026-11-17T10:00:00Z') };
const SCHOOL = SaveSchoolSchema.parse({
  name: 'Bright Future College', location: { stateCode: 'LA', lga: 'Surulere' }, addressLine: '12 Adeniran Ogunsanya St',
  curricula: ['NIGERIAN', 'BRITISH'], levels: ['JSS', 'SSS'],
});
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('schools', () => {
  let repo: FakeSchools;
  let create: CreateSchoolUseCase, list: ListMySchoolsUseCase, update: UpdateSchoolUseCase, verify: RequestSchoolVerificationUseCase;

  beforeEach(() => {
    repo = new FakeSchools();
    create = new CreateSchoolUseCase(repo as never, events as never);
    list = new ListMySchoolsUseCase(repo as never);
    update = new UpdateSchoolUseCase(repo as never);
    verify = new RequestSchoolVerificationUseCase(repo as never, media as never, events as never, clock as never);
  });

  it('creator becomes OWNER and sees the school', async () => {
    const s = await create.execute('owner', SCHOOL);
    expect(s.myRole).toBe('OWNER');
    expect(s.slug).toBe('bright-future-college');
    expect(await list.execute('owner')).toHaveLength(1);
    expect(await list.execute('someone-else')).toHaveLength(0);
  });

  it('gives a second school with the same name a different slug', async () => {
    await create.execute('a', SCHOOL);
    const second = await create.execute('b', SCHOOL);
    expect(second.slug).toMatch(/^bright-future-college-[0-9a-f]{4}$/);
  });

  it('hides schools from non-members and blocks recruiters from editing', async () => {
    const s = await create.execute('owner', SCHOOL);
    expect(await codeOf(update.execute('stranger', s.id, SCHOOL))).toBe(ErrorCode.SCHOOL_NOT_FOUND);
    repo.members.push({ schoolId: s.id, userId: 'rec', role: 'RECRUITER' });
    expect(await codeOf(update.execute('rec', s.id, SCHOOL))).toBe(ErrorCode.NOT_A_SCHOOL_MEMBER);
  });

  it('moves to PENDING on a verification request, once', async () => {
    const s = await create.execute('owner', SCHOOL);
    const pending = await verify.execute('owner', s.id, { cacNumber: 'RC 123456' });
    expect(pending.verificationStatus).toBe('PENDING');
    expect(pending.cacNumber).toBe('RC123456');
    expect(await codeOf(verify.execute('owner', s.id, { cacNumber: 'RC123456' }))).toBe(ErrorCode.VERIFICATION_ALREADY_REQUESTED);
  });

  it('sends a verified school back to review when it is renamed', async () => {
    const s = await create.execute('owner', SCHOOL);
    repo.schools.set(s.id, { ...repo.schools.get(s.id)!, verificationStatus: 'VERIFIED' });
    const same = await update.execute('owner', s.id, { ...SCHOOL, description: 'New description' });
    expect(same.verificationStatus).toBe('VERIFIED');
    const renamed = await update.execute('owner', s.id, { ...SCHOOL, name: 'Brighter Future College' });
    expect(renamed.verificationStatus).toBe('PENDING');
  });

  it('attaches an uploaded CAC certificate, and rejects one that is not a valid upload', async () => {
    const s = await create.execute('owner', SCHOOL);
    expect(await codeOf(verify.execute('owner', s.id, { cacNumber: 'RC123456', cacDocumentAssetId: 'bad' }))).toBe(ErrorCode.UPLOAD_INVALID);
    const pending = await verify.execute('owner', s.id, { cacNumber: 'RC123456', cacDocumentAssetId: 'a-cert' });
    expect(pending.hasCacDocument).toBe(true);
  });
});
