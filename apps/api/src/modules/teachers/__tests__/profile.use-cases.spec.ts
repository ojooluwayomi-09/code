import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, SaveTeacherProfileSchema, type SaveTeacherProfileRequest } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import type { SaveProfileData, TeacherProfileRecord } from '../teachers.types';
import { AddPortfolioItemUseCase, RemovePortfolioItemUseCase, SetProfileMediaUseCase } from '../use-cases/files.use-cases';
import { GetPublicProfileUseCase, ProfileViews, SaveMyProfileUseCase } from '../use-cases/profile.use-cases';

class FakeProfiles {
  rows = new Map<string, TeacherProfileRecord>();
  async findByUserId(id: string) { return this.rows.get(id) ?? null; }
  async findPublicBySlug(slug: string) { return [...this.rows.values()].find((r) => r.slug === slug && r.isPublic) ?? null; }
  async slugExists(slug: string) { return [...this.rows.values()].some((r) => r.slug === slug); }
  async save(userId: string, slug: string, d: SaveProfileData) {
    const prev = this.rows.get(userId);
    const r: TeacherProfileRecord = {
      userId, slug, fullName: d.fullName, headline: d.headline ?? null, bio: d.bio ?? null, educationLevel: d.educationLevel ?? null,
      yearsExperience: d.yearsExperience ?? null, stateCode: d.location?.stateCode ?? null, lga: d.location?.lga ?? null,
      maxCommuteKm: d.maxCommuteKm ?? null, salaryMinKobo: d.salary?.minKobo ?? null, salaryMaxKobo: d.salary?.maxKobo ?? null,
      curricula: d.curricula, videoEmbedUrl: d.videoEmbedUrl ?? null, isPublic: d.isPublic, hiddenByModerationAt: null, strengthPercent: d.strengthPercent, verifiedCheckCount: prev?.verifiedCheckCount ?? 0,
      badgeTier: 'NEW', updatedAt: new Date(), subjects: d.subjects, availability: d.availability,
      photoAssetId: prev?.photoAssetId ?? null, videoAssetId: prev?.videoAssetId ?? null, portfolio: prev?.portfolio ?? [],
    };
    this.rows.set(userId, r);
    return r;
  }
  async setAsset(userId: string, field: 'photoAssetId' | 'videoAssetId', assetId: string | null) { this.rows.get(userId)![field] = assetId; }
  async setStrength(userId: string, p: number) { this.rows.get(userId)!.strengthPercent = p; }
  async addPortfolioItem(userId: string, d: { type: 'OTHER'; title: string; assetId: string }) {
    this.rows.get(userId)!.portfolio.push({ id: `item-${d.assetId}`, ...d });
  }
  async removePortfolioItem(userId: string, itemId: string) {
    const r = this.rows.get(userId)!;
    const item = r.portfolio.find((p) => p.id === itemId);
    if (!item) return null;
    r.portfolio = r.portfolio.filter((p) => p !== item);
    return item.assetId;
  }
}

/** Assets "a-*" are usable by u1; everything resolves to a fake URL. */
class FakeMedia {
  released: string[] = [];
  async requireUsable(assetId: string, owner: string) {
    if (!assetId.startsWith('a-') || owner !== 'u1') throw new AppError(ErrorCode.UPLOAD_INVALID, 422, 'no');
  }
  async resolve(ids: (string | null)[]) {
    return new Map(ids.filter((x): x is string => !!x).map((id) => [id, { id, kind: 'X', mime: 'application/pdf', url: `https://files/${id}` }]));
  }
  async release(id: string | null) { if (id) this.released.push(id); }
}
const events = { published: [] as { name: string }[], async publish(e: { name: string }) { this.published.push(e); } };
const parse = (p: SaveTeacherProfileRequest) => SaveTeacherProfileSchema.parse(p);

const FULL: SaveTeacherProfileRequest = {
  fullName: 'Amara Okafor',
  headline: 'Maths teacher, WAEC specialist',
  bio: 'Six years teaching JSS and SSS Mathematics in Ikeja. Strong WAEC and IGCSE results.',
  educationLevel: 'BACHELORS',
  yearsExperience: 6,
  location: { stateCode: 'LA', lga: 'Ikeja' },
  maxCommuteKm: 8,
  salary: { minKobo: 15_000_000, maxKobo: 25_000_000 },
  subjects: [{ subjectCode: 'MATHEMATICS', levels: ['JSS', 'SSS'], yearsExperience: 6 }],
  curricula: ['NIGERIAN', 'IGCSE'],
  availability: [{ weekday: 1, startMin: 480, endMin: 960 }],
  videoEmbedUrl: 'https://www.youtube.com/watch?v=abc123',
};

describe('teacher profile', () => {
  let profiles: FakeProfiles;
  let save: SaveMyProfileUseCase;
  let getPublic: GetPublicProfileUseCase;

  let media: FakeMedia;
  let setMedia: SetProfileMediaUseCase;
  let addItem: AddPortfolioItemUseCase;
  let removeItem: RemovePortfolioItemUseCase;

  beforeEach(() => {
    profiles = new FakeProfiles();
    media = new FakeMedia();
    events.published = [];
    const views = new ProfileViews(media as never);
    save = new SaveMyProfileUseCase(profiles as never, views, events as never);
    getPublic = new GetPublicProfileUseCase(profiles as never, views);
    setMedia = new SetProfileMediaUseCase(profiles as never, media as never, views);
    addItem = new AddPortfolioItemUseCase(profiles as never, media as never, views);
    removeItem = new RemovePortfolioItemUseCase(profiles as never, media as never, views);
  });

  it('creates a profile with a readable slug and strength score', async () => {
    const out = await save.execute('u1', parse({ fullName: 'Amara Okafor' }));
    expect(out.slug).toMatch(/^amara-okafor-[0-9a-f]{4}$/);
    expect(out.strength.percent).toBe(0);
    expect(out.strength.nextAction?.key).toBe('video');
    expect(out.isPublic).toBe(true);
    expect(events.published.map((e) => e.name)).toEqual(['teachers.profile_saved']);
  });

  it('scores a full profile (photo, portfolio, verification still to come)', async () => {
    const out = await save.execute('u1', parse(FULL));
    expect(out.strength.percent).toBe(70);
    expect(profiles.rows.get('u1')!.strengthPercent).toBe(70);
  });

  it('keeps the same public link when the teacher renames themselves', async () => {
    const first = await save.execute('u1', parse(FULL));
    const second = await save.execute('u1', parse({ ...FULL, fullName: 'Amara Okafor-Bello' }));
    expect(second.slug).toBe(first.slug);
    expect(second.fullName).toBe('Amara Okafor-Bello');
  });

  it('public view hides salary, commute, availability and exact location', async () => {
    const { slug } = await save.execute('u1', parse(FULL));
    const pub = await getPublic.execute(slug);
    expect(pub.area).toEqual({ stateCode: 'LA', lga: 'Ikeja' });
    for (const key of ['salary', 'maxCommuteKm', 'availability', 'salaryMinKobo', 'location', 'userId']) {
      expect(pub).not.toHaveProperty(key);
    }
  });

  it('hidden profiles look exactly like missing ones', async () => {
    const { slug } = await save.execute('u1', parse({ ...FULL, isPublic: false }));
    const err = await getPublic.execute(slug).catch((e: unknown) => e);
    expect((err as AppError).code).toBe(ErrorCode.PROFILE_NOT_FOUND);
    expect((err as AppError).status).toBe(404);
  });

  it('rejects an LGA from the wrong state and non-YouTube/Vimeo videos', () => {
    expect(() => parse({ ...FULL, location: { stateCode: 'LA', lga: 'Garki' } })).toThrow();
    expect(() => parse({ ...FULL, videoEmbedUrl: 'https://example.com/v.mp4' })).toThrow();
  });

  it('files need a saved profile first', async () => {
    const err = await setMedia.execute('u1', 'photo', 'a-photo').catch((e: unknown) => e);
    expect((err as AppError).code).toBe(ErrorCode.PROFILE_NOT_FOUND);
  });

  it('adding a photo raises strength, shows on the public page, and replacing it deletes the old file', async () => {
    const { slug } = await save.execute('u1', parse(FULL));
    const withPhoto = await setMedia.execute('u1', 'photo', 'a-photo1');
    expect(withPhoto.photoUrl).toBe('https://files/a-photo1');
    expect(withPhoto.strength.percent).toBe(80);
    expect(profiles.rows.get('u1')!.strengthPercent).toBe(80);
    expect((await getPublic.execute(slug)).photoUrl).toBe('https://files/a-photo1');

    await setMedia.execute('u1', 'photo', 'a-photo2');
    expect(media.released).toEqual(['a-photo1']);
    const removed = await setMedia.execute('u1', 'photo', null);
    expect(removed.photoUrl).toBeNull();
    expect(media.released).toEqual(['a-photo1', 'a-photo2']);
  });

  it("rejects someone else's (or an unfinished) upload", async () => {
    await save.execute('u1', parse(FULL));
    const err = await setMedia.execute('u1', 'video', 'not-mine').catch((e: unknown) => e);
    expect((err as AppError).code).toBe(ErrorCode.UPLOAD_INVALID);
  });

  it('an uploaded video counts as the video intro', async () => {
    await save.execute('u1', parse({ fullName: 'Amara Okafor' }));
    const out = await setMedia.execute('u1', 'video', 'a-video');
    expect(out.videoUrl).toBe('https://files/a-video');
    expect(out.strength.nextAction?.key).not.toBe('video');
  });

  it('portfolio: add, cap at 10, remove (deleting the file); never on the public page', async () => {
    const { slug } = await save.execute('u1', parse(FULL));
    for (let i = 0; i < 10; i++) await addItem.execute('u1', { type: 'OTHER', title: `Doc ${i}`, assetId: `a-${i}` });
    const full = await addItem.execute('u1', { type: 'OTHER', title: 'Extra', assetId: 'a-x' }).catch((e: unknown) => e);
    expect((full as AppError).code).toBe(ErrorCode.PORTFOLIO_FULL);

    const after = await removeItem.execute('u1', 'item-a-0');
    expect(after.portfolio).toHaveLength(9);
    expect(media.released).toEqual(['a-0']);
    expect(await getPublic.execute(slug)).not.toHaveProperty('portfolio');

    const missing = await removeItem.execute('u1', 'nope').catch((e: unknown) => e);
    expect((missing as AppError).status).toBe(404);
  });
});
