/** Typical monthly pay as quartiles, in kobo. */
export interface PayQuartiles {
  p25Kobo: number;
  p50Kobo: number;
  p75Kobo: number;
}

export interface Benchmark extends PayQuartiles {
  source: 'ESTIMATE' | 'PLATFORM';
  sampleSize: number;
}

/** Below this many real jobs we keep showing the starting estimate. */
export const MIN_PLATFORM_SAMPLES = 5;

/** Linear-interpolation percentile (same method as spreadsheets' PERCENTILE.INC). `sorted` must be ascending and non-empty. */
export function percentile(sorted: readonly number[], p: number): number {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return Math.round(sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo));
}

/** Round to the nearest ₦5,000 so guidance reads naturally (₦185,000, not ₦183,712). */
export const roundToFiveThousandNaira = (kobo: number): number => Math.round(kobo / 500_000) * 500_000;

/**
 * Pay guidance for a subject/level/state.
 * @param samples monthly salary midpoints (kobo) from real jobs posted on the platform
 * @param estimate our starting estimate, used until there are enough real jobs
 */
export function salaryBenchmark(samples: readonly number[], estimate: PayQuartiles, minSamples = MIN_PLATFORM_SAMPLES): Benchmark {
  if (samples.length < minSamples) return { ...estimate, source: 'ESTIMATE', sampleSize: samples.length };
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    p25Kobo: roundToFiveThousandNaira(percentile(sorted, 0.25)),
    p50Kobo: roundToFiveThousandNaira(percentile(sorted, 0.5)),
    p75Kobo: roundToFiveThousandNaira(percentile(sorted, 0.75)),
    source: 'PLATFORM',
    sampleSize: samples.length,
  };
}

/** How an offered range compares with the benchmark, judged by its midpoint. Drives the wizard's hint. */
export function payFit(range: { minKobo: number; maxKobo: number }, b: PayQuartiles): 'BELOW' | 'TYPICAL' | 'ABOVE' {
  const mid = (range.minKobo + range.maxKobo) / 2;
  if (mid < b.p25Kobo) return 'BELOW';
  if (mid > b.p75Kobo) return 'ABOVE';
  return 'TYPICAL';
}
