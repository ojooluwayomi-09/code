import type { SchoolLevel, SubjectCode } from '@r2t/contracts';
import type { PayQuartiles } from '@r2t/domain';

/**
 * STARTING ESTIMATES: monthly pay at Lagos private schools, Nov 2026, in naira.
 * ⚠ Drafted as a reasonable starting point, NOT from a survey. Review and correct these.
 * They are shown to schools as "estimate" and are replaced automatically by real platform
 * data once MIN_PLATFORM_SAMPLES jobs exist for a subject + level (packages/domain/salary-benchmarks).
 * International-curriculum schools (British, IGCSE, IB, American) typically pay above these.
 */
const BASE_BY_LEVEL_NAIRA: Record<SchoolLevel, [p25: number, p50: number, p75: number]> = {
  CRECHE_NURSERY: [80_000, 110_000, 160_000],
  PRIMARY: [90_000, 130_000, 190_000],
  JSS: [110_000, 160_000, 230_000],
  SSS: [130_000, 190_000, 280_000],
};

/** Hard-to-fill subjects pay more. Anything not listed uses 1.0. */
const SUBJECT_PREMIUM: Partial<Record<SubjectCode, number>> = {
  MATHEMATICS: 1.15, FURTHER_MATHEMATICS: 1.2, PHYSICS: 1.15, CHEMISTRY: 1.15,
  COMPUTER_STUDIES: 1.15, CODING_ROBOTICS: 1.2, FRENCH: 1.15, ACCOUNTING: 1.1,
};

const toKobo = (naira: number) => Math.round(naira / 5_000) * 5_000 * 100;

export function estimatedPay(subjectCode: string, level: SchoolLevel): PayQuartiles {
  const [p25, p50, p75] = BASE_BY_LEVEL_NAIRA[level];
  const k = SUBJECT_PREMIUM[subjectCode as SubjectCode] ?? 1;
  return { p25Kobo: toKobo(p25 * k), p50Kobo: toKobo(p50 * k), p75Kobo: toKobo(p75 * k) };
}
