import { Injectable } from '@nestjs/common';
import type { ReportTargetType } from '@r2t/contracts';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { MODERATION_CONFIG } from '../moderation.config';
import type { ActionRecord, NewAction, NewReport, ReportRecord } from '../moderation.types';

@Injectable()
export class ReportsRepository {
  constructor(private readonly uow: UnitOfWork) {}

  private get db() {
    return this.uow.db;
  }

  async exists(reporterUserId: string, targetType: ReportTargetType, targetId: string): Promise<boolean> {
    return (await this.db.report.count({ where: { reporterUserId, targetType, targetId } })) > 0;
  }

  countSince(reporterUserId: string, since: Date): Promise<number> {
    return this.db.report.count({ where: { reporterUserId, createdAt: { gte: since } } });
  }

  /** False if this person already reported it (a race with `exists`). */
  async create(r: NewReport, at: Date): Promise<boolean> {
    try {
      await this.db.report.create({ data: { ...r, createdAt: at } });
      return true;
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') return false;
      throw e;
    }
  }

  listOpen(): Promise<ReportRecord[]> {
    return this.db.report.findMany({ where: { status: 'OPEN' }, orderBy: { createdAt: 'asc' }, take: MODERATION_CONFIG.queueScanLimit }) as Promise<ReportRecord[]>;
  }

  /** Separate people with an open report about the target (for auto-hide). */
  async openReporterCount(targetType: ReportTargetType, targetId: string): Promise<number> {
    return (await this.db.report.findMany({ where: { targetType, targetId, status: 'OPEN' }, distinct: ['reporterUserId'], select: { reporterUserId: true } })).length;
  }

  listForTarget(targetType: ReportTargetType, targetId: string): Promise<ReportRecord[]> {
    return this.db.report.findMany({ where: { targetType, targetId }, orderBy: { createdAt: 'asc' }, take: MODERATION_CONFIG.caseReportLimit }) as Promise<ReportRecord[]>;
  }

  /** Closes every open report about the target. Returns how many were closed. */
  async resolveOpen(targetType: ReportTargetType, targetId: string, status: 'DISMISSED' | 'ACTIONED', at: Date): Promise<number> {
    const r = await this.db.report.updateMany({ where: { targetType, targetId, status: 'OPEN' }, data: { status, resolvedAt: at } });
    return r.count;
  }

  async addAction(targetType: ReportTargetType, targetId: string, a: NewAction, at: Date): Promise<void> {
    await this.db.moderationAction.create({ data: { targetType, targetId, ...a, createdAt: at } });
  }

  actions(targetType: ReportTargetType, targetId: string): Promise<ActionRecord[]> {
    return this.db.moderationAction.findMany({
      where: { targetType, targetId }, orderBy: { createdAt: 'asc' }, select: { action: true, note: true, adminUserId: true, affectedUserIds: true, createdAt: true },
    }) as Promise<ActionRecord[]>;
  }
}
