import { Injectable } from '@nestjs/common';
import type { JobViewStats, RecordView, TeacherViewStats } from '@r2t/contracts';
import { Clock, watDate } from '../../../core/time/clock';
import { JobsFacade } from '../../jobs';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { notFound } from '../analytics.errors';
import { PageViewsRepository } from '../infrastructure/page-views.repository';

const daysAgo = (now: Date, n: number) => watDate(new Date(now.getTime() - n * 86_400_000));

/**
 * Counts a public page view. Quietly ignores unknown pages and people viewing their own
 * profile or their own school's job, so counts only reflect other people's interest.
 */
@Injectable()
export class RecordViewUseCase {
  constructor(
    private readonly views: PageViewsRepository,
    private readonly teachers: TeachersFacade,
    private readonly jobs: JobsFacade,
    private readonly schools: SchoolsFacade,
    private readonly clock: Clock,
  ) {}

  async execute(viewerUserId: string | null, v: RecordView): Promise<void> {
    const viewerSchools = viewerUserId ? await this.schools.schoolIdsOf(viewerUserId) : [];
    let targetId: string | null;
    if (v.target === 'TEACHER') {
      targetId = await this.teachers.idBySlug(v.slug);
      if (targetId && targetId === viewerUserId) return; // own profile
    } else {
      const job = await this.jobs.summaryBySlug(v.slug);
      targetId = job?.id ?? null;
      if (job && viewerSchools.includes(job.schoolId)) return; // own school's job
    }
    if (!targetId) return;
    await this.views.record({
      target: v.target,
      targetId,
      viewerKey: viewerUserId ? `u:${viewerUserId}` : `a:${v.visitorKey}`,
      viewerSchoolId: viewerSchools[0] ?? null,
      day: watDate(this.clock.now()),
    });
  }
}

@Injectable()
export class MyProfileViewsUseCase {
  constructor(private readonly views: PageViewsRepository, private readonly clock: Clock) {}

  async execute(teacherId: string): Promise<TeacherViewStats> {
    const now = this.clock.now();
    const [last7Days, last30Days, schoolsLast30Days] = await Promise.all([
      this.views.countSince('TEACHER', teacherId, daysAgo(now, 6)),
      this.views.countSince('TEACHER', teacherId, daysAgo(now, 29)),
      this.views.distinctSchoolsSince(teacherId, daysAgo(now, 29)),
    ]);
    return { last7Days, last30Days, schoolsLast30Days };
  }
}

@Injectable()
export class SchoolJobViewsUseCase {
  constructor(
    private readonly views: PageViewsRepository,
    private readonly schools: SchoolsFacade,
    private readonly jobs: JobsFacade,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string, schoolId: string): Promise<JobViewStats> {
    if (!(await this.schools.roleOf(userId, schoolId))) throw notFound(); // non-members: as if it doesn't exist
    const ids = await this.jobs.idsForSchool(schoolId);
    return { stats: await this.views.jobCounts(ids, daysAgo(this.clock.now(), 6)) };
  }
}
