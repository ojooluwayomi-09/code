export type BadgeTier = 'NEW' | 'VERIFIED' | 'TOP_RATED';
export type CheckType = 'ID_DOCUMENT' | 'DEGREE' | 'TRCN' | 'REFERENCE' | 'NIN_AUTO';
export type CheckStatus = 'PENDING' | 'IN_REVIEW' | 'VERIFIED' | 'REJECTED';

/** Decision 0006: VERIFIED = ID document reviewed + degree + TRCN (manual review at MVP). */
export const VERIFIED_REQUIRES: readonly CheckType[] = ['ID_DOCUMENT', 'DEGREE', 'TRCN'];

export const TOP_RATED_RULES_V1 = { minRatings: 3, minAverage: 4.5 } as const;

export interface BadgeInput {
  checks: ReadonlyArray<{ type: CheckType; status: CheckStatus }>;
  ratingCount: number;
  ratingAverage: number;
  upheldReports: number;
}

export function computeBadgeTier(input: BadgeInput, rules = TOP_RATED_RULES_V1): BadgeTier {
  const verifiedTypes = new Set(input.checks.filter((c) => c.status === 'VERIFIED').map((c) => c.type));
  const isVerified = VERIFIED_REQUIRES.every((t) => verifiedTypes.has(t));
  if (!isVerified) return 'NEW';
  const isTopRated =
    input.upheldReports === 0 &&
    input.ratingCount >= rules.minRatings &&
    input.ratingAverage >= rules.minAverage;
  return isTopRated ? 'TOP_RATED' : 'VERIFIED';
}
