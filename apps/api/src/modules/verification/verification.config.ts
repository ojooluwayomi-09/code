/** ADR 0006: delete the document image this long after the review decision (the decision itself is kept). */
export const VERIFICATION_CONFIG = {
  evidenceRetentionDays: 90,
  /** How often the cleanup runs. */
  cleanupEveryMs: 60 * 60 * 1000,
} as const;
