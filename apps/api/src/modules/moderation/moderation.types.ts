import type { ModerationActionType, ReportReason, ReportStatus, ReportTargetType } from '@r2t/contracts';

export interface ReportRecord {
  id: string;
  reporterUserId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  targetLabel: string;
  targetContent: string | null;
  subjectUserId: string | null;
  subjectSchoolId: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
}

export type NewReport = Omit<ReportRecord, 'id' | 'status' | 'createdAt' | 'resolvedAt'>;

export interface ActionRecord {
  action: ModerationActionType;
  note: string;
  /** Null when the system did it (auto-hide). */
  adminUserId: string | null;
  affectedUserIds: string[];
  createdAt: Date;
}

export type NewAction = Omit<ActionRecord, 'createdAt'>;

/** A reported thing, resolved to its ID plus what reviewers need to see. */
export interface ResolvedTarget {
  targetId: string;
  label: string;
  content: string | null;
  subjectUserId: string | null;
  subjectSchoolId: string | null;
}
