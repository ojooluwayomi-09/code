import { Injectable } from '@nestjs/common';
import type { PublicJob, PublicJobsQuery, SalaryBenchmark, SalaryBenchmarkQuery } from '@r2t/contracts';
import { salaryBenchmark } from '@r2t/domain';
import { Clock, watDate } from '../../../core/time/clock';
import { SchoolsFacade } from '../../schools';
import { JobsRepository } from '../infrastructure/jobs.repository';
import { JOBS_CONFIG } from '../jobs.config';
import { jobNotFound } from '../jobs.errors';
import { toPublicJobView } from '../jobs.mapper';
import type { JobRecord } from '../jobs.types';
import { estimatedPay } from '../salary-estimates.config';

const published = (r: JobRecord): r is JobRecord & { postedAt: Date } => r.postedAt !== null;

/** The public jobs board: open jobs, newest first, with simple filters. */
@Injectable()
export class ListPublicJobsUseCase {
  constructor(private readonly jobs: JobsRepository, private readonly schools: SchoolsFacade, private readonly clock: Clock) {}

  async execute(q: PublicJobsQuery): Promise<{ items: PublicJob[]; nextCursor: string | null }> {
    const today = watDate(this.clock.now());
    const page = await this.jobs.listOpen(q, today);
    const schools = await this.schools.publicSummaries(page.items.map((j) => j.schoolId));
    const items = page.items.flatMap((j) => {
      const s = schools.get(j.schoolId);
      return s && published(j) ? [toPublicJobView(j, s, today)] : [];
    });
    return { items, nextCursor: page.nextCursor };
  }
}

/** One public job page. Closed/filled jobs still resolve (old links), marked as not accepting applications. */
@Injectable()
export class GetPublicJobUseCase {
  constructor(private readonly jobs: JobsRepository, private readonly schools: SchoolsFacade, private readonly clock: Clock) {}

  async execute(slug: string): Promise<PublicJob> {
    const job = await this.jobs.findPublishedBySlug(slug);
    if (!job || !published(job)) throw jobNotFound();
    const school = (await this.schools.publicSummaries([job.schoolId])).get(job.schoolId);
    if (!school) throw jobNotFound();
    return toPublicJobView(job, school, watDate(this.clock.now()));
  }
}

/** Typical pay: real platform data once there's enough, otherwise our starting estimate. */
@Injectable()
export class GetSalaryBenchmarkUseCase {
  constructor(private readonly jobs: JobsRepository, private readonly clock: Clock) {}

  async execute(q: SalaryBenchmarkQuery): Promise<SalaryBenchmark> {
    const since = new Date(this.clock.now().getTime() - JOBS_CONFIG.salaryLookbackDays * 86_400_000);
    const samples = await this.jobs.salaryMidpoints(q.subjectCode, q.level, q.stateCode, since);
    return salaryBenchmark(samples, estimatedPay(q.subjectCode, q.level));
  }
}
