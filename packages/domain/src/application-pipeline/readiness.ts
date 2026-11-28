/** What a teacher's profile must have before they can apply, so schools never get an empty application. */
export interface ApplyReadinessInput {
  hasProfile: boolean;
  subjectCount: number;
  hasLocation: boolean;
}

export type ApplyBlocker = 'PROFILE' | 'SUBJECTS' | 'LOCATION';

/** Empty array = ready to apply. Otherwise, what to fix, in the order to show it. */
export function applyBlockers(p: ApplyReadinessInput): ApplyBlocker[] {
  if (!p.hasProfile) return ['PROFILE'];
  const out: ApplyBlocker[] = [];
  if (p.subjectCount === 0) out.push('SUBJECTS');
  if (!p.hasLocation) out.push('LOCATION');
  return out;
}
