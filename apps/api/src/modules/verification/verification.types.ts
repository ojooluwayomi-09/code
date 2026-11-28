import type { CheckStatus, CheckType } from '@r2t/contracts';

export interface CheckRecord {
  id: string;
  teacherId: string;
  type: CheckType;
  status: CheckStatus;
  evidenceAssetId: string | null;
  documentNumber: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  rejectionReason: string | null;
}
