import { describe, expect, it } from 'vitest';
import { computeBadgeTier, type BadgeInput } from './badge-tier';

const verifiedChecks: BadgeInput['checks'] = [
  { type: 'ID_DOCUMENT', status: 'VERIFIED' },
  { type: 'DEGREE', status: 'VERIFIED' },
  { type: 'TRCN', status: 'VERIFIED' },
];
const base: BadgeInput = { checks: verifiedChecks, ratingCount: 0, ratingAverage: 0, upheldReports: 0 };

describe('computeBadgeTier', () => {
  it('is NEW when any required check is missing', () => {
    expect(computeBadgeTier({ ...base, checks: verifiedChecks.slice(0, 2) })).toBe('NEW');
  });
  it('is NEW when TRCN is only in review', () => {
    expect(computeBadgeTier({ ...base, checks: [...verifiedChecks.slice(0, 2), { type: 'TRCN', status: 'IN_REVIEW' }] })).toBe('NEW');
  });
  it('is VERIFIED with ID document + degree + TRCN', () => {
    expect(computeBadgeTier(base)).toBe('VERIFIED');
  });
  it('is TOP_RATED with enough good ratings and no upheld reports', () => {
    expect(computeBadgeTier({ ...base, ratingCount: 3, ratingAverage: 4.6 })).toBe('TOP_RATED');
  });
  it('drops back to VERIFIED with an upheld report', () => {
    expect(computeBadgeTier({ ...base, ratingCount: 10, ratingAverage: 5, upheldReports: 1 })).toBe('VERIFIED');
  });
});
