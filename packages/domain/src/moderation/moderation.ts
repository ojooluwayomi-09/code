import type { ReportPriority, ReportReason } from '@r2t/contracts';

/** Reasons that put someone at risk (money or safety): reviewed first. */
export const URGENT_REPORT_REASONS: readonly ReportReason[] = ['SCAM', 'HARASSMENT'];

/** Separate people reporting the same thing before it's treated as urgent. */
export const URGENT_REPORTER_COUNT = 3;

/** How urgently a reported item needs review: any money/safety reason, or several separate reporters. */
export const reportPriority = (reasons: readonly ReportReason[], distinctReporters: number): ReportPriority =>
  reasons.some((r) => URGENT_REPORT_REASONS.includes(r)) || distinctReporters >= URGENT_REPORTER_COUNT ? 'HIGH' : 'NORMAL';

/** Review order: urgent first, then whatever has waited longest. */
export const compareReportCases = (
  a: { priority: ReportPriority; firstReportedAt: Date },
  b: { priority: ReportPriority; firstReportedAt: Date },
): number => (a.priority === b.priority ? a.firstReportedAt.getTime() - b.firstReportedAt.getTime() : a.priority === 'HIGH' ? -1 : 1);

/** Separate people reporting the same thing before it's hidden automatically, until the review team decides. */
export const AUTO_HIDE_REPORTER_COUNT = 3;

/** Hide automatically once enough separate people (all with verified phones) report it, unless it's hidden already. */
export const shouldAutoHide = (distinctOpenReporters: number, alreadyHidden: boolean): boolean =>
  !alreadyHidden && distinctOpenReporters >= AUTO_HIDE_REPORTER_COUNT;
