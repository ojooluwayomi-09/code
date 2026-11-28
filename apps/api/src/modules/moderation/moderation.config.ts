export const MODERATION_CONFIG = {
  /** Reports one person can send in 24 hours (stops report-flooding). */
  maxReportsPerDay: 10,
  /** Length of the label copied from a message (the full text is kept separately). */
  messageLabelChars: 80,
  /** Open reports loaded for the queue. */
  queueScanLimit: 2000,
  /** Reports shown on one case. */
  caseReportLimit: 100,
} as const;
