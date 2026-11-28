import { Injectable } from '@nestjs/common';
import type { DecisionAction, ModerationDecision, ReportCase, ReportQueue, ReportTargetType } from '@r2t/contracts';
import { compareReportCases, reportPriority } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock } from '../../../core/time/clock';
import { IdentityFacade } from '../../identity';
import { JobsFacade } from '../../jobs';
import { ReportsRepository } from '../infrastructure/reports.repository';
import { caseNotFound, notApplicable, ownCase } from '../moderation.errors';
import type { ActionRecord, ReportRecord } from '../moderation.types';
import { ReportTargets } from './targets';

const priorityOf = (reports: readonly ReportRecord[]) =>
  reportPriority([...new Set(reports.map((r) => r.reason))], new Set(reports.map((r) => r.reporterUserId)).size);

/** Accounts suspended by this case and not reinstated by it since. */
const suspendedByCase = (actions: readonly ActionRecord[]): string[] => {
  const ids = new Set<string>();
  for (const a of actions) {
    if (a.action === 'SUSPEND') a.affectedUserIds.forEach((id) => ids.add(id));
    if (a.action === 'REINSTATE') a.affectedUserIds.forEach((id) => ids.delete(id));
  }
  return [...ids];
};

/** What a reviewer can do, given where things stand. */
const allowedActions = (s: { open: number; hidden: boolean; suspended: number }): DecisionAction[] => [
  ...(s.open > 0 ? (['DISMISS'] as const) : []),
  ...(!s.hidden ? (['HIDE'] as const) : []),
  ...(s.suspended === 0 ? (['SUSPEND'] as const) : []),
  ...(s.hidden ? (['RESTORE'] as const) : []),
  ...(s.suspended > 0 ? (['REINSTATE'] as const) : []),
];

/** Open reports grouped by what was reported: urgent first, then oldest first. */
@Injectable()
export class ReportQueueUseCase {
  constructor(private readonly reports: ReportsRepository) {}

  async execute(): Promise<ReportQueue> {
    const groups = new Map<string, { first: ReportRecord; last: ReportRecord; all: ReportRecord[] }>();
    for (const r of await this.reports.listOpen()) {
      const key = `${r.targetType}:${r.targetId}`;
      const g = groups.get(key);
      if (g) { g.all.push(r); g.last = r; } else groups.set(key, { first: r, last: r, all: [r] });
    }
    const cases = [...groups.values()].map(({ first, last, all }) => ({
      targetType: first.targetType, targetId: first.targetId, label: first.targetLabel,
      openReports: all.length, reasons: [...new Set(all.map((r) => r.reason))], priority: priorityOf(all),
      firstReportedAt: first.createdAt, lastReportedAt: last.createdAt,
    }));
    return {
      items: cases.sort(compareReportCases).map((c) => ({ ...c, firstReportedAt: c.firstReportedAt.toISOString(), lastReportedAt: c.lastReportedAt.toISOString() })),
    };
  }
}

/** Everything about one reported thing: what was reported, every report, past decisions and where things stand. */
@Injectable()
export class GetReportCaseUseCase {
  constructor(private readonly reports: ReportsRepository, private readonly targets: ReportTargets, private readonly identity: IdentityFacade) {}

  async execute(type: ReportTargetType, targetId: string): Promise<ReportCase> {
    const [all, actions, link, hidden] = await Promise.all([
      this.reports.listForTarget(type, targetId), this.reports.actions(type, targetId), this.targets.link(type, targetId), this.targets.isHidden(type, targetId),
    ]);
    const [first] = all;
    if (!first) throw caseNotFound();
    const open = all.filter((r) => r.status === 'OPEN');
    const suspended = (await this.identity.suspendedAmong(suspendedByCase(actions))).size;
    return {
      targetType: type, targetId, label: first.targetLabel, link, content: first.targetContent,
      priority: priorityOf(open.length ? open : all),
      reports: all.map((r) => ({ id: r.id, reason: r.reason, details: r.details, status: r.status, reporterId: r.reporterUserId, at: r.createdAt.toISOString() })),
      history: actions.map((a) => ({ action: a.action, note: a.note, at: a.createdAt.toISOString(), automatic: a.adminUserId === null, accounts: a.affectedUserIds.length })),
      state: { hidden, suspendedAccounts: suspended },
      allowedActions: allowedActions({ open: open.length, hidden, suspended }),
    };
  }
}

/**
 * The review team's decision:
 * - DISMISS: nothing wrong. Closes the reports, and shows it again if it was only hidden automatically.
 * - HIDE: takes the profile/job/message out of view. Closes the reports as acted on.
 * - SUSPEND: hides it and suspends the account(s) behind it (for a job: the school's owners, and all its jobs are hidden).
 * - RESTORE: shows it again (and dismisses any open reports).
 * - REINSTATE: lifts the suspensions this case made (and shows the school's other jobs again).
 */
@Injectable()
export class DecideReportCaseUseCase {
  constructor(
    private readonly reports: ReportsRepository,
    private readonly targets: ReportTargets,
    private readonly getCase: GetReportCaseUseCase,
    private readonly identity: IdentityFacade,
    private readonly jobs: JobsFacade,
    private readonly events: EventBus,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(adminId: string, type: ReportTargetType, targetId: string, d: ModerationDecision): Promise<ReportCase> {
    const all = await this.reports.listForTarget(type, targetId);
    const [first] = all;
    if (!first) throw caseNotFound();
    if (await this.targets.isOwnCase(adminId, first)) throw ownCase();
    const before = await this.getCase.execute(type, targetId);
    if (!before.allowedActions.includes(d.action)) throw notApplicable();

    const now = this.clock.now();
    const actions = await this.reports.actions(type, targetId);
    let affected: string[] = [];
    let close: 'DISMISSED' | 'ACTIONED' = 'ACTIONED';

    // Other modules make their own changes first; then the decision is recorded.
    switch (d.action) {
      case 'DISMISS': {
        close = 'DISMISSED';
        const lastVisibility = actions.filter((a) => a.action !== 'DISMISS' && a.action !== 'REINSTATE').at(-1);
        if (before.state.hidden && lastVisibility?.action === 'AUTO_HIDE') await this.targets.setHidden(type, targetId, false, now);
        break;
      }
      case 'HIDE':
        await this.targets.setHidden(type, targetId, true, now);
        break;
      case 'SUSPEND':
        if (!before.state.hidden) await this.targets.setHidden(type, targetId, true, now);
        affected = await this.identity.suspend(await this.targets.accountsBehind(type, first));
        if (type === 'JOB' && first.subjectSchoolId) await this.jobs.hideAllForSchool(first.subjectSchoolId, now);
        break;
      case 'RESTORE':
        close = 'DISMISSED';
        await this.targets.setHidden(type, targetId, false, now);
        break;
      case 'REINSTATE':
        affected = await this.identity.reinstate(suspendedByCase(actions));
        if (type === 'JOB' && first.subjectSchoolId) {
          for (const a of actions.filter((x) => x.action === 'SUSPEND')) await this.jobs.unhideForSchool(first.subjectSchoolId, a.createdAt);
        }
        break;
    }

    const hiddenAfter = await this.targets.isHidden(type, targetId);
    const reviewedReporterIds = [...new Set(all.filter((r) => r.status === 'OPEN').map((r) => r.reporterUserId))];
    await this.uow.run(async () => {
      await this.reports.resolveOpen(type, targetId, close, now);
      await this.reports.addAction(type, targetId, { action: d.action, note: d.note, adminUserId: adminId, affectedUserIds: affected }, now);
      await this.events.publish(createEvent('moderation.decided', {
        targetType: type, targetId, action: d.action, label: first.targetLabel, reviewedReporterIds,
        subjectUserId: first.subjectUserId, subjectSchoolId: first.subjectSchoolId,
        becameHidden: !before.state.hidden && hiddenAfter, becameVisible: before.state.hidden && !hiddenAfter,
      }));
    });
    return this.getCase.execute(type, targetId);
  }
}
