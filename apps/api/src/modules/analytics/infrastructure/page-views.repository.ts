import { Injectable } from '@nestjs/common';
import type { ViewTarget } from '@r2t/contracts';
import { PrismaService } from '../../../core/database/prisma.service';

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

@Injectable()
export class PageViewsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Records a view; a repeat by the same viewer on the same day is ignored. */
  async record(v: { target: ViewTarget; targetId: string; viewerKey: string; viewerSchoolId: string | null; day: string }): Promise<void> {
    await this.prisma.pageView.createMany({ data: [{ ...v, day: asDate(v.day) }], skipDuplicates: true });
  }

  async countSince(target: ViewTarget, targetId: string, sinceDay: string): Promise<number> {
    return this.prisma.pageView.count({ where: { target, targetId, day: { gte: asDate(sinceDay) } } });
  }

  async distinctSchoolsSince(targetId: string, sinceDay: string): Promise<number> {
    const rows = await this.prisma.pageView.findMany({
      where: { target: 'TEACHER', targetId, viewerSchoolId: { not: null }, day: { gte: asDate(sinceDay) } },
      distinct: ['viewerSchoolId'],
      select: { viewerSchoolId: true },
    });
    return rows.length;
  }

  /** Per job: views in the window and all time. */
  async jobCounts(jobIds: string[], sinceDay: string): Promise<Record<string, { last7Days: number; total: number }>> {
    if (jobIds.length === 0) return {};
    const [all, recent] = await Promise.all([
      this.prisma.pageView.groupBy({ by: ['targetId'], where: { target: 'JOB', targetId: { in: jobIds } }, _count: { _all: true } }),
      this.prisma.pageView.groupBy({ by: ['targetId'], where: { target: 'JOB', targetId: { in: jobIds }, day: { gte: asDate(sinceDay) } }, _count: { _all: true } }),
    ]);
    const out: Record<string, { last7Days: number; total: number }> = {};
    for (const r of all) out[r.targetId] = { total: r._count._all, last7Days: 0 };
    for (const r of recent) out[r.targetId]!.last7Days = r._count._all;
    return out;
  }

  /** Housekeeping: views older than `before` (counters only use recent days; job totals cover what's kept). */
  async deleteBefore(before: Date): Promise<number> {
    return (await this.prisma.pageView.deleteMany({ where: { createdAt: { lt: before } } })).count;
  }
}
