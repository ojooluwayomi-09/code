import { describe, expect, it } from 'vitest';
import { strengthInputFromProfile } from './from-profile';

const empty = { subjects: [], curricula: [], availability: [] };

describe('strengthInputFromProfile', () => {
  it('maps an empty profile to all-missing', () => {
    expect(strengthInputFromProfile(empty)).toEqual({
      hasPhoto: false, hasBio: false, subjectCount: 0, curriculumCount: 0, hasSalaryAndCommute: false,
      hasAvailability: false, hasVideoIntro: false, portfolioCount: 0, verifiedCheckCount: 0,
    });
  });
  it('only counts a bio of 40+ characters', () => {
    expect(strengthInputFromProfile({ ...empty, bio: 'Short bio' }).hasBio).toBe(false);
    expect(strengthInputFromProfile({ ...empty, bio: 'x'.repeat(40) }).hasBio).toBe(true);
  });
  it('needs both salary and commute', () => {
    const salary = { minKobo: 1, maxKobo: 2 };
    expect(strengthInputFromProfile({ ...empty, salary }).hasSalaryAndCommute).toBe(false);
    expect(strengthInputFromProfile({ ...empty, salary, maxCommuteKm: 5 }).hasSalaryAndCommute).toBe(true);
  });
  it('passes extras through', () => {
    const r = strengthInputFromProfile(
      { ...empty, videoEmbedUrl: 'https://youtu.be/x', availability: [{ weekday: 1, startMin: 0, endMin: 60 }] },
      { hasPhoto: true, portfolioCount: 2, verifiedCheckCount: 1 },
    );
    expect(r).toMatchObject({ hasPhoto: true, portfolioCount: 2, verifiedCheckCount: 1, hasVideoIntro: true, hasAvailability: true });
  });
  it('counts an uploaded video file as a video intro', () => {
    expect(strengthInputFromProfile(empty, { hasVideoFile: true }).hasVideoIntro).toBe(true);
  });
});
