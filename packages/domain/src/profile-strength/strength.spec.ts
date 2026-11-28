import { describe, expect, it } from 'vitest';
import { computeProfileStrength, PROFILE_STRENGTH_CHECKLIST_V1, type ProfileStrengthInput } from './strength';

const empty: ProfileStrengthInput = {
  hasPhoto: false, hasBio: false, subjectCount: 0, curriculumCount: 0, hasSalaryAndCommute: false,
  hasAvailability: false, hasVideoIntro: false, portfolioCount: 0, verifiedCheckCount: 0,
};
const full: ProfileStrengthInput = {
  hasPhoto: true, hasBio: true, subjectCount: 2, curriculumCount: 1, hasSalaryAndCommute: true,
  hasAvailability: true, hasVideoIntro: true, portfolioCount: 1, verifiedCheckCount: 3,
};

describe('computeProfileStrength', () => {
  it('weights add up to 100', () => {
    expect(PROFILE_STRENGTH_CHECKLIST_V1.reduce((s, i) => s + i.points, 0)).toBe(100);
  });
  it('is 0% for an empty profile and suggests the highest-value action', () => {
    expect(computeProfileStrength(empty)).toEqual({
      percent: 0,
      nextAction: { key: 'video', prompt: 'Add a video intro to rank higher in school searches', points: 15 },
    });
  });
  it('is 100% with no next action for a complete profile', () => {
    expect(computeProfileStrength(full)).toEqual({ percent: 100, nextAction: null });
  });
  it('suggests the video when only the video is missing', () => {
    const r = computeProfileStrength({ ...full, hasVideoIntro: false });
    expect(r.percent).toBe(85);
    expect(r.nextAction?.key).toBe('video');
  });
});
