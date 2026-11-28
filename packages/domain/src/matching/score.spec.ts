import { describe, expect, it } from 'vitest';
import { LGA_CENTRES } from '@r2t/contracts';
import { distanceKm } from './distance';
import { MATCH_WEIGHTS_V1, rankMatches, scoreMatch, type MatchJob, type MatchTeacher } from './score';

const at = (lga: string) => LGA_CENTRES.LA![lga]!;
const N = (naira: number) => naira * 100;

const job: MatchJob = {
  subjectCode: 'MATHEMATICS', levels: ['SSS'], curricula: ['NIGERIAN', 'BRITISH'],
  salary: { minKobo: N(180_000), maxKobo: N(250_000) }, minYearsExperience: 3, location: at('Surulere'),
};
const teacher: MatchTeacher = {
  subjects: [{ subjectCode: 'MATHEMATICS', levels: ['JSS', 'SSS'], yearsExperience: 6 }],
  curricula: ['NIGERIAN'], salary: { minKobo: N(150_000), maxKobo: N(220_000) }, maxCommuteKm: 15,
  yearsExperience: 6, location: at('Mushin'), badgeTier: 'NEW', strengthPercent: 70,
};

describe('matching', () => {
  it('weights add up to 100', () => {
    expect(Object.values(MATCH_WEIGHTS_V1).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('measures LGA-centre distances sensibly', () => {
    expect(distanceKm(at('Surulere'), at('Surulere'))).toBe(0);
    const d = distanceKm(at('Surulere'), at('Mushin'));
    expect(d).toBeGreaterThan(2);
    expect(d).toBeLessThan(6);
    expect(distanceKm(at('Ikeja'), at('Epe'))).toBeGreaterThan(60);
  });

  it('a good fit is eligible, with reasons in display order', () => {
    const r = scoreMatch(job, teacher);
    expect(r.eligible).toBe(true);
    if (!r.eligible) return;
    expect(r.reasons.map((x) => x.kind)).toEqual(['SUBJECT', 'EXPERIENCE', 'DISTANCE', 'CURRICULUM', 'BUDGET_FIT']);
    expect(r.score).toBeGreaterThan(50);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it('hard filters: subject at the right level, travel distance, pay, known location', () => {
    expect(scoreMatch({ ...job, levels: ['PRIMARY'] }, teacher)).toEqual({ eligible: false, why: 'SUBJECT' });
    expect(scoreMatch({ ...job, location: at('Epe') }, teacher)).toEqual({ eligible: false, why: 'DISTANCE' });
    expect(scoreMatch(job, { ...teacher, salary: { minKobo: N(300_000), maxKobo: N(400_000) } })).toEqual({ eligible: false, why: 'PAY' });
    expect(scoreMatch(job, { ...teacher, location: null })).toEqual({ eligible: false, why: 'NO_LOCATION' });
  });

  it('uses 15 km when the teacher gave no travel limit', () => {
    expect(scoreMatch({ ...job, location: at('Ikeja') }, { ...teacher, location: at('Surulere'), maxCommuteKm: null }).eligible).toBe(true);
    expect(scoreMatch({ ...job, location: at('Badagry') }, { ...teacher, maxCommuteKm: null }).eligible).toBe(false);
  });

  it('verified, closer, more experienced teachers rank higher', () => {
    const near = scoreMatch(job, { ...teacher, location: at('Surulere') });
    const verified = scoreMatch(job, { ...teacher, badgeTier: 'VERIFIED' });
    const top = scoreMatch(job, { ...teacher, badgeTier: 'TOP_RATED', curricula: ['NIGERIAN', 'BRITISH'] });
    const junior = scoreMatch(job, { ...teacher, subjects: [{ subjectCode: 'MATHEMATICS', levels: ['SSS'], yearsExperience: 1 }], yearsExperience: 1 });
    const base = scoreMatch(job, teacher);
    const s = (r: ReturnType<typeof scoreMatch>) => (r.eligible ? r.score : -1);
    expect(s(near)).toBeGreaterThan(s(base));
    expect(s(verified)).toBeGreaterThan(s(base));
    expect(s(top)).toBeGreaterThan(s(verified));
    expect(s(junior)).toBeLessThan(s(base));
    if (verified.eligible) expect(verified.reasons.at(-1)).toEqual({ kind: 'VERIFIED' });
  });

  it('teachers who stated no pay still match, without a "fits budget" chip; partial overlap scores less', () => {
    const noPay = scoreMatch(job, { ...teacher, salary: null, yearsExperience: null, subjects: [{ subjectCode: 'MATHEMATICS', levels: ['SSS'] }] });
    expect(noPay.eligible && noPay.reasons.some((r) => r.kind === 'BUDGET_FIT')).toBe(false);
    expect(noPay.eligible && noPay.reasons.some((r) => r.kind === 'EXPERIENCE')).toBe(false);
    const lowJobPay = scoreMatch({ ...job, salary: { minKobo: N(230_000), maxKobo: N(250_000) } }, teacher);
    expect(lowJobPay.eligible && lowJobPay.reasons.some((r) => r.kind === 'BUDGET_FIT')).toBe(false);
    const noCurricula = scoreMatch({ ...job, curricula: [] }, teacher);
    expect(noCurricula.eligible).toBe(true);
  });

  it('ranks best first, ties broken by distance, ineligible dropped', () => {
    const ranked = rankMatches([
      { item: 'far', result: { eligible: true, score: 70, reasons: [], km: 9 } },
      { item: 'out', result: { eligible: false, why: 'PAY' } },
      { item: 'near', result: { eligible: true, score: 70, reasons: [], km: 2 } },
      { item: 'best', result: { eligible: true, score: 90, reasons: [], km: 12 } },
    ]);
    expect(ranked.map((r) => r.item)).toEqual(['best', 'near', 'far']);
  });
});
