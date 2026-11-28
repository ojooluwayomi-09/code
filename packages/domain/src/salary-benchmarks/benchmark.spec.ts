import { describe, expect, it } from 'vitest';
import { payFit, percentile, roundToFiveThousandNaira, salaryBenchmark } from './benchmark';

const N = (naira: number) => naira * 100;
const estimate = { p25Kobo: N(150_000), p50Kobo: N(190_000), p75Kobo: N(250_000) };

describe('salary benchmark', () => {
  it('uses the estimate until there are enough real jobs', () => {
    expect(salaryBenchmark([N(100_000), N(120_000)], estimate)).toEqual({ ...estimate, source: 'ESTIMATE', sampleSize: 2 });
  });
  it('switches to platform quartiles, rounded to ₦5,000', () => {
    const b = salaryBenchmark([N(200_000), N(120_000), N(160_000), N(180_000), N(140_000)], estimate);
    expect(b).toEqual({ p25Kobo: N(140_000), p50Kobo: N(160_000), p75Kobo: N(180_000), source: 'PLATFORM', sampleSize: 5 });
  });
  it('interpolates percentiles', () => {
    expect(percentile([10, 20], 0.5)).toBe(15);
    expect(percentile([7], 0.75)).toBe(7);
    expect(roundToFiveThousandNaira(N(183_712))).toBe(N(185_000));
  });
  it('judges an offer by its midpoint', () => {
    expect(payFit({ minKobo: N(100_000), maxKobo: N(140_000) }, estimate)).toBe('BELOW');
    expect(payFit({ minKobo: N(150_000), maxKobo: N(220_000) }, estimate)).toBe('TYPICAL');
    expect(payFit({ minKobo: N(250_000), maxKobo: N(300_000) }, estimate)).toBe('ABOVE');
  });
});
