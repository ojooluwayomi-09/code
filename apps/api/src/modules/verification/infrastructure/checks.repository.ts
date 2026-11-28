import { Injectable } from '@nestjs/common';
import type { CheckType } from '@r2t/contracts';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import type { CheckRecord } from '../verification.types';

const select = {
  id: true, teacherId: true, type: true, status: true, evidenceAssetId: true, documentNumber: true,
  submittedAt: true, reviewedAt: true, rejectionReason: true,
} as const;

@Injectable()
export class ChecksRepository {
  constructor(private readonly uow: UnitOfWork) {}

  private get db() {
    return this.uow.db;
  }

  listForTeacher(teacherId: string): Promise<CheckRecord[]> {
    return this.db.verificationCheck.findMany({ where: { teacherId }, orderBy: { type: 'asc' }, select }) as Promise<CheckRecord[]>;
  }

  findById(id: string): Promise<CheckRecord | null> {
    return this.db.verificationCheck.findUnique({ where: { id }, select }) as Promise<CheckRecord | null>;
  }

  findOne(teacherId: string, type: CheckType): Promise<CheckRecord | null> {
    return this.db.verificationCheck.findUnique({ where: { teacherId_type: { teacherId, type } }, select }) as Promise<CheckRecord | null>;
  }

  /** New submission, or a replacement after rejection / while in review: back to IN_REVIEW, decision cleared. */
  async submit(teacherId: string, type: CheckType, evidenceAssetId: string, documentNumber: string | null, at: Date): Promise<void> {
    const reset = { status: 'IN_REVIEW' as const, evidenceAssetId, documentNumber, submittedAt: at, reviewedAt: null, reviewedByUserId: null, rejectionReason: null, evidenceDeleteAt: null };
    await this.db.verificationCheck.upsert({ where: { teacherId_type: { teacherId, type } }, create: { teacherId, type, ...reset }, update: reset });
  }

  listInReview(): Promise<CheckRecord[]> {
    return this.db.verificationCheck.findMany({ where: { status: 'IN_REVIEW' }, orderBy: { submittedAt: 'asc' }, select }) as Promise<CheckRecord[]>;
  }

  /** Decides only if still IN_REVIEW (two reviewers can't both decide). */
  async decide(id: string, status: 'VERIFIED' | 'REJECTED', reviewerId: string, reason: string | null, at: Date, deleteEvidenceAt: Date): Promise<boolean> {
    const { count } = await this.db.verificationCheck.updateMany({
      where: { id, status: 'IN_REVIEW' },
      data: { status, reviewedByUserId: reviewerId, reviewedAt: at, rejectionReason: reason, evidenceDeleteAt: deleteEvidenceAt },
    });
    return count === 1;
  }

  /** Decided checks whose document image is past its deletion date. */
  async dueForEvidenceDeletion(now: Date, limit: number): Promise<{ id: string; evidenceAssetId: string }[]> {
    return this.db.verificationCheck.findMany({
      where: { evidenceDeleteAt: { lte: now }, evidenceAssetId: { not: null } }, select: { id: true, evidenceAssetId: true }, take: limit,
    }) as Promise<{ id: string; evidenceAssetId: string }[]>;
  }

  async clearEvidence(id: string): Promise<void> {
    await this.db.verificationCheck.update({ where: { id }, data: { evidenceAssetId: null } });
  }

  async logView(checkId: string, viewerUserId: string): Promise<void> {
    await this.db.verificationDocumentView.create({ data: { checkId, viewerUserId } });
  }
}
