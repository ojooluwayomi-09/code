import { Injectable } from '@nestjs/common';
import type { MyVerification, SubmitCheck } from '@r2t/contracts';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { Clock } from '../../../core/time/clock';
import { MediaFacade } from '../../media';
import { TeachersFacade } from '../../teachers';
import { ChecksRepository } from '../infrastructure/checks.repository';
import { alreadyVerified, needsProfile } from '../verification.errors';

@Injectable()
export class MyVerificationUseCase {
  constructor(private readonly checks: ChecksRepository, private readonly teachers: TeachersFacade) {}

  async execute(teacherId: string): Promise<MyVerification> {
    const [rows, summary] = await Promise.all([this.checks.listForTeacher(teacherId), this.teachers.getSummary(teacherId)]);
    return {
      badgeTier: summary?.badgeTier ?? 'NEW',
      checks: rows.map((c) => ({
        type: c.type, status: c.status, documentNumber: c.documentNumber, submittedAt: c.submittedAt.toISOString(),
        reviewedAt: c.reviewedAt?.toISOString() ?? null, rejectionReason: c.status === 'REJECTED' ? c.rejectionReason : null,
      })),
    };
  }
}

/** Upload (or re-upload) one document for review. A replaced document is deleted straight away. */
@Injectable()
export class SubmitCheckUseCase {
  constructor(
    private readonly checks: ChecksRepository,
    private readonly teachers: TeachersFacade,
    private readonly media: MediaFacade,
    private readonly mine: MyVerificationUseCase,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(teacherId: string, input: SubmitCheck): Promise<MyVerification> {
    if (!(await this.teachers.applyReadiness(teacherId)).hasProfile) throw needsProfile();
    const existing = await this.checks.findOne(teacherId, input.type);
    if (existing?.status === 'VERIFIED') throw alreadyVerified();
    await this.media.requireUsable(input.assetId, teacherId, 'VERIFICATION_DOCUMENT');
    const previousAsset = existing?.evidenceAssetId ?? null; // read before the update replaces it
    await this.uow.run(() => this.checks.submit(teacherId, input.type, input.assetId, input.documentNumber ?? null, this.clock.now()));
    if (previousAsset && previousAsset !== input.assetId) await this.media.release(previousAsset);
    return this.mine.execute(teacherId);
  }
}
