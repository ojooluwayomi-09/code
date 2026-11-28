/** Interview slot rules (PROJECT_STRUCTURE R8: tunables here, versioned with the code). */
export const INTERVIEW_RULES = {
  maxSlots: 5,
  /** Slots must start at least this far ahead, so the teacher has time to pick and plan. */
  minLeadMinutes: 60,
  /** …and no further ahead than this. */
  maxAheadDays: 60,
  minDurationMinutes: 15,
  maxDurationMinutes: 240,
} as const;

export type SlotProblem = 'NONE' | 'TOO_MANY' | 'TOO_SOON' | 'TOO_FAR' | 'DUPLICATE' | 'OVERLAP';

/** Checks a set of proposed start times. Overlap means two slots closer together than the interview length. */
export function checkSlots(starts: readonly Date[], durationMinutes: number, now: Date): SlotProblem {
  if (starts.length === 0 || starts.length > INTERVIEW_RULES.maxSlots) return 'TOO_MANY';
  const sorted = [...starts].sort((a, b) => a.getTime() - b.getTime());
  for (const s of sorted) {
    if (s.getTime() - now.getTime() < INTERVIEW_RULES.minLeadMinutes * 60_000) return 'TOO_SOON';
    if (s.getTime() - now.getTime() > INTERVIEW_RULES.maxAheadDays * 86_400_000) return 'TOO_FAR';
  }
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i]!.getTime() - sorted[i - 1]!.getTime();
    if (gap === 0) return 'DUPLICATE';
    if (gap < durationMinutes * 60_000) return 'OVERLAP';
  }
  return 'NONE';
}

export type ReminderKind = '24H' | '1H';

/**
 * Which reminder (if any) is due now for a booked interview. Each is sent once;
 * the 1-hour one wins if both are due (e.g. booked 30 minutes ahead: skip the 24-hour one).
 */
export function dueReminder(p: { startsAt: Date; now: Date; sent24h: boolean; sent1h: boolean }): ReminderKind | null {
  const until = p.startsAt.getTime() - p.now.getTime();
  if (until <= 0) return null;
  if (!p.sent1h && until <= 60 * 60_000) return '1H';
  if (!p.sent24h && !p.sent1h && until <= 24 * 3_600_000 && until > 60 * 60_000) return '24H';
  return null;
}
