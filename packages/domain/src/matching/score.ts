import type { BadgeTier, GeoPoint, MatchReason, SchoolLevel } from '@r2t/contracts';
import { distanceKm } from './distance';

/**
 * Weights for the soft score (sum = 100). Versioned so we can compare versions later (ARCHITECTURE §6).
 * Rating and recent activity join in Phase 4, when ratings exist.
 */
export const MATCH_WEIGHTS_V1 = {
  subjectExperience: 20,
  curriculum: 15,
  distance: 20,
  salaryFit: 15,
  badge: 10,
  profileStrength: 10,
  meetsExperience: 10,
} as const;

/** If a teacher hasn't said how far they'll travel, assume this many km. */
export const DEFAULT_MAX_COMMUTE_KM = 15;
/** Subject experience reaches full marks at this many years. */
const FULL_EXPERIENCE_YEARS = 8;

export interface MatchJob {
  subjectCode: string;
  levels: readonly SchoolLevel[];
  curricula: readonly string[];
  salary: { minKobo: number; maxKobo: number };
  minYearsExperience: number | null;
  location: GeoPoint | null;
}

export interface MatchTeacher {
  subjects: readonly { subjectCode: string; levels: readonly SchoolLevel[]; yearsExperience?: number }[];
  curricula: readonly string[];
  salary: { minKobo: number; maxKobo: number } | null;
  maxCommuteKm: number | null;
  yearsExperience: number | null;
  location: GeoPoint | null;
  badgeTier: BadgeTier;
  strengthPercent: number;
}

export type MatchResult =
  | { eligible: false; why: 'SUBJECT' | 'DISTANCE' | 'PAY' | 'NO_LOCATION' }
  | { eligible: true; score: number; reasons: MatchReason[]; km: number };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/**
 * Does this teacher fit this job, and how well?
 * Hard filters:
 *  1. teaches the subject at one of the job's levels
 *  2. within the teacher's travel distance (LGA centre to LGA centre)
 *  3. the teacher's minimum pay isn't above the job's maximum
 * Then a 0–100 score with the reasons behind it.
 */
export function scoreMatch(job: MatchJob, t: MatchTeacher, w = MATCH_WEIGHTS_V1): MatchResult {
  const subject = t.subjects.find((s) => s.subjectCode === job.subjectCode && s.levels.some((l) => job.levels.includes(l)));
  if (!subject) return { eligible: false, why: 'SUBJECT' };
  if (!job.location || !t.location) return { eligible: false, why: 'NO_LOCATION' };
  const km = distanceKm(job.location, t.location);
  const maxKm = t.maxCommuteKm ?? DEFAULT_MAX_COMMUTE_KM;
  if (km > maxKm) return { eligible: false, why: 'DISTANCE' };
  if (t.salary && t.salary.minKobo > job.salary.maxKobo) return { eligible: false, why: 'PAY' };

  const reasons: MatchReason[] = [{ kind: 'SUBJECT', subjectCode: job.subjectCode }];
  const years = subject.yearsExperience ?? t.yearsExperience ?? 0;
  if (years > 0) reasons.push({ kind: 'EXPERIENCE', years });
  reasons.push({ kind: 'DISTANCE', km: Math.round(km) });

  const sharedCurricula = job.curricula.filter((c) => t.curricula.includes(c));
  if (sharedCurricula[0]) reasons.push({ kind: 'CURRICULUM', curriculum: sharedCurricula[0] });
  // Pay fits when the teacher's expected range overlaps the job's (no stated expectation counts as fitting).
  const payFits = !t.salary || t.salary.maxKobo >= job.salary.minKobo;
  if (t.salary && payFits) reasons.push({ kind: 'BUDGET_FIT' });
  const verified = t.badgeTier !== 'NEW';
  if (verified) reasons.push({ kind: 'VERIFIED' });

  const score =
    w.subjectExperience * clamp01(years / FULL_EXPERIENCE_YEARS) +
    w.curriculum * (job.curricula.length ? sharedCurricula.length / job.curricula.length : 1) +
    w.distance * (1 - km / maxKm) +
    w.salaryFit * (payFits ? 1 : 0.5) +
    w.badge * (t.badgeTier === 'TOP_RATED' ? 1 : verified ? 0.8 : 0) +
    w.profileStrength * clamp01(t.strengthPercent / 100) +
    w.meetsExperience * (job.minYearsExperience === null || years >= job.minYearsExperience ? 1 : 0);

  return { eligible: true, score: Math.round(score), reasons, km };
}

/** Rank eligible matches, best first (ties: closer first). */
export function rankMatches<T>(items: readonly { item: T; result: MatchResult }[]): { item: T; score: number; reasons: MatchReason[] }[] {
  return items
    .flatMap(({ item, result }) => (result.eligible ? [{ item, score: result.score, reasons: result.reasons, km: result.km }] : []))
    .sort((a, b) => b.score - a.score || a.km - b.km)
    .map(({ item, score, reasons }) => ({ item, score, reasons }));
}
