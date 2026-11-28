import { Injectable } from '@nestjs/common';
import type { CheckReview, Decision, ReviewQueue, SchoolReview } from '@r2t/contracts';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock } from '../../../core/time/clock';
import { MediaFacade } from '../../media';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { ChecksRepository } from '../infrastructure/checks.repository';
import { VERIFICATION_CONFIG } from '../verification.config';
import { checkNotFound, notAwaitingReview, ownCheck } from '../verification.errors';

/** Everything waiting for a decision, oldest first. */
@Injectable()
export class ReviewQueueUseCase {
  constructor(private readonly checks: ChecksRepository, private readonly teachers: TeachersFacade, private readonly schools: SchoolsFacade) {}

  async execute(): Promise<ReviewQueue> {
    const pending = await this.checks.listInReview();
    const [cards, schools] = await Promise.all([this.teachers.candidateCards(pending.map((c) => c.teacherId)), this.schools.pendingVerification()]);
    return {
      teacherChecks: pending.map((c) => ({
        id: c.id, type: c.type, submittedAt: c.submittedAt.toISOString(),
        teacher: { fullName: cards.get(c.teacherId)?.fullName ?? 'Unknown teacher', slug: cards.get(c.teacherId)?.slug ?? '' },
      })),
      schools,
    };
  }
}

/** One teacher document. Every opening is logged, since these are ID documents (NDPA). */
@Injectable()
export class GetCheckForReviewUseCase {
  constructor(private readonly checks: ChecksRepository, private readonly teachers: TeachersFacade, private readonly media: MediaFacade) {}

  async execute(reviewerId: string, checkId: string): Promise<CheckReview> {
    const c = await this.checks.findById(checkId);
    if (!c) throw checkNotFound();
    if (c.teacherId === reviewerId) throw ownCheck();
    const [cards, others, files] = await Promise.all([
      this.teachers.candidateCards([c.teacherId]),
      this.checks.listForTeacher(c.teacherId),
      this.media.resolve([c.evidenceAssetId]),
    ]);
    await this.checks.logView(c.id, reviewerId);
    const card = cards.get(c.teacherId);
    const doc = c.evidenceAssetId ? files.get(c.evidenceAssetId) : undefined;
    return {
      id: c.id, type: c.type, status: c.status, documentNumber: c.documentNumber,
      documentUrl: doc?.url ?? null, documentMime: doc?.mime ?? null, submittedAt: c.submittedAt.toISOString(),
      teacher: { fullName: card?.fullName ?? 'Unknown teacher', slug: card?.slug ?? '', photoUrl: card?.photoUrl ?? null },
      otherChecks: others.filter((o) => o.id !== c.id).map((o) => ({ type: o.type, status: o.status })),
    };
  }
}

/** Approve or reject a teacher document. Teachers recompute the badge from the event. */
@Injectable()
export class DecideCheckUseCase {
  constructor(private readonly checks: ChecksRepository, private readonly events: EventBus, private readonly uow: UnitOfWork, private readonly clock: Clock) {}

  async execute(reviewerId: string, checkId: string, d: Decision): Promise<void> {
    const c = await this.checks.findById(checkId);
    if (!c) throw checkNotFound();
    if (c.teacherId === reviewerId) throw ownCheck();
    const now = this.clock.now();
    const deleteAt = new Date(now.getTime() + VERIFICATION_CONFIG.evidenceRetentionDays * 86_400_000);
    await this.uow.run(async () => {
      const ok = await this.checks.decide(c.id, d.decision === 'APPROVE' ? 'VERIFIED' : 'REJECTED', reviewerId, d.decision === 'REJECT' ? d.reason : null, now, deleteAt);
      if (!ok) throw notAwaitingReview();
      const verifiedTypes = (await this.checks.listForTeacher(c.teacherId)).filter((x) => x.status === 'VERIFIED').map((x) => x.type);
      await this.events.publish(createEvent('verification.teacher_checks_changed', {
        teacherId: c.teacherId, verifiedTypes, decided: { type: c.type, decision: d.decision },
      }));
    });
  }
}

@Injectable()
export class SchoolReviewUseCases {
  constructor(private readonly schools: SchoolsFacade) {}

  async view(schoolId: string): Promise<SchoolReview> {
    const s = await this.schools.reviewView(schoolId);
    if (!s) throw checkNotFound();
    return s;
  }

  async decide(reviewerId: string, schoolId: string, d: Decision): Promise<void> {
    if (!(await this.schools.reviewView(schoolId))) throw checkNotFound();
    if (await this.schools.roleOf(reviewerId, schoolId)) throw ownCheck(); // can't approve your own school
    if (!(await this.schools.decideVerification(schoolId, d, reviewerId))) throw notAwaitingReview();
  }
}
