import { describe, expect, it } from 'vitest';
import { VerificationListener } from '../listeners/verification.listener';

const profile = {
  userId: 't1', slug: 't1', fullName: 'Amara', headline: null, bio: null, educationLevel: null, yearsExperience: null,
  stateCode: 'LA', lga: 'Ikeja', maxCommuteKm: null, salaryMinKobo: null, salaryMaxKobo: null, curricula: [], videoEmbedUrl: null,
  photoAssetId: null, videoAssetId: null, isPublic: true, strengthPercent: 0, verifiedCheckCount: 0, badgeTier: 'NEW', updatedAt: new Date(),
  subjects: [{ subjectCode: 'MATHEMATICS', levels: ['SSS'] }], availability: [], portfolio: [],
};

describe('verification listener', () => {
  const run = async (verifiedTypes: string[]) => {
    const saved: Record<string, unknown>[] = [];
    const repo = { async findByUserId() { return profile; }, async setVerification(_: string, d: Record<string, unknown>) { saved.push(d); } };
    await new VerificationListener(repo as never).onChecksChanged({ payload: { teacherId: 't1', verifiedTypes } } as never);
    return saved[0];
  };

  it('ID + degree + TRCN → Verified badge, and the strength meter gets its verification points', async () => {
    const d = await run(['ID_DOCUMENT', 'DEGREE', 'TRCN']);
    expect(d).toMatchObject({ badgeTier: 'VERIFIED', verifiedCheckCount: 3 });
    expect(d!.strengthPercent).toBeGreaterThan((await run([]))!.strengthPercent as number);
  });

  it('missing TRCN → still NEW', async () => {
    expect(await run(['ID_DOCUMENT', 'DEGREE'])).toMatchObject({ badgeTier: 'NEW', verifiedCheckCount: 2 });
  });
});
