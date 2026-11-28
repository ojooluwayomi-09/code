import { Injectable } from '@nestjs/common';
import type { CreateReport } from '@r2t/contracts';
import { shouldAutoHide } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock } from '../../../core/time/clock';
import { IdentityFacade } from '../../identity';
import { ReportsRepository } from '../infrastructure/reports.repository';
import { MODERATION_CONFIG } from '../moderation.config';
import { alreadyReported, reportLimitReached } from '../moderation.errors';
import type { ResolvedTarget } from '../moderation.types';
import { ReportTargets } from './targets';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Someone flags a teacher profile, a job, or a message sent to them. One report per person per thing.
 * Reporters need a confirmed email and verified phone (one account per phone), so 3 separate reports
 * mean 3 real people, and then the thing is hidden automatically until the review team decides.
 */
@Injectable()
export class CreateReportUseCase {
  constructor(
    private readonly reports: ReportsRepository,
    private readonly targets: ReportTargets,
    private readonly identity: IdentityFacade,
    private readonly events: EventBus,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(reporterId: string, input: CreateReport): Promise<{ received: true }> {
    await this.identity.requireVerified(reporterId);
    const now = this.clock.now();
    if ((await this.reports.countSince(reporterId, new Date(now.getTime() - DAY_MS))) >= MODERATION_CONFIG.maxReportsPerDay) throw reportLimitReached();
    const t = await this.targets.resolve(reporterId, input.targetType, input.target);
    if (await this.reports.exists(reporterId, input.targetType, t.targetId)) throw alreadyReported();
    const created = await this.reports.create({
      reporterUserId: reporterId, targetType: input.targetType, targetId: t.targetId, reason: input.reason, details: input.details || null,
      targetLabel: t.label, targetContent: t.content, subjectUserId: t.subjectUserId, subjectSchoolId: t.subjectSchoolId,
    }, now);
    if (!created) throw alreadyReported();
    await this.autoHide(input.targetType, t, now);
    return { received: true };
  }

  private async autoHide(type: CreateReport['targetType'], t: ResolvedTarget, now: Date): Promise<void> {
    const { targetId } = t;
    const reporters = await this.reports.openReporterCount(type, targetId);
    if (!shouldAutoHide(reporters, await this.targets.isHidden(type, targetId))) return;
    await this.targets.setHidden(type, targetId, true, now);
    await this.uow.run(async () => {
      await this.reports.addAction(type, targetId, { action: 'AUTO_HIDE', note: `Hidden after ${reporters} separate reports, until reviewed`, adminUserId: null, affectedUserIds: [] }, now);
      await this.events.publish(createEvent('moderation.decided', {
        targetType: type, targetId, action: 'AUTO_HIDE', label: t.label, reviewedReporterIds: [],
        subjectUserId: t.subjectUserId, subjectSchoolId: t.subjectSchoolId, becameHidden: true, becameVisible: false,
      }));
    });
  }
}
