import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { ChangeJobStatus, Job, SaveJob } from '@r2t/contracts';
import { canMoveJob, slugify } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock, watDate } from '../../../core/time/clock';
import { IdentityFacade } from '../../identity';
import { SchoolsFacade } from '../../schools';
import { JobsRepository } from '../infrastructure/jobs.repository';
import { JOB_PERMISSIONS } from '../jobs.config';
import { closingDateInPast, illegalJobMove, jobFilled, jobNotFound, notAllowedForJobs } from '../jobs.errors';
import { toJobView } from '../jobs.mapper';
import type { JobRecord } from '../jobs.types';

/** Shared permission check: the user must be a member of the school with a role that manages jobs. */
@Injectable()
export class JobAccess {
  constructor(private readonly schools: SchoolsFacade, private readonly jobs: JobsRepository) {}

  async requireForSchool(userId: string, schoolId: string): Promise<void> {
    const role = await this.schools.roleOf(userId, schoolId);
    if (!role) throw jobNotFound(); // don't reveal the school's jobs to outsiders
    if (!(JOB_PERMISSIONS.manage as readonly string[]).includes(role)) throw notAllowedForJobs();
  }

  async requireJob(userId: string, jobId: string): Promise<JobRecord> {
    const job = await this.jobs.findById(jobId);
    if (!job) throw jobNotFound();
    await this.requireForSchool(userId, job.schoolId);
    return job;
  }
}

@Injectable()
export class ListSchoolJobsUseCase {
  constructor(private readonly access: JobAccess, private readonly jobs: JobsRepository) {}

  async execute(userId: string, schoolId: string): Promise<Job[]> {
    await this.access.requireForSchool(userId, schoolId);
    return (await this.jobs.listForSchool(schoolId)).map(toJobView);
  }
}

@Injectable()
export class GetJobUseCase {
  constructor(private readonly access: JobAccess) {}

  async execute(userId: string, jobId: string): Promise<Job> {
    return toJobView(await this.access.requireJob(userId, jobId));
  }
}

/** New jobs start as drafts; the slug (public link) is fixed now so shared links never break. */
@Injectable()
export class CreateJobUseCase {
  constructor(private readonly access: JobAccess, private readonly jobs: JobsRepository) {}

  async execute(userId: string, schoolId: string, input: SaveJob): Promise<Job> {
    await this.access.requireForSchool(userId, schoolId);
    const slug = await this.uniqueSlug(`${input.title} ${input.location.lga}`);
    return toJobView(await this.jobs.create(schoolId, userId, slug, input));
  }

  private async uniqueSlug(text: string): Promise<string> {
    const base = slugify(text, 60);
    for (let i = 0; i < 5; i++) {
      const candidate = `${base}-${randomBytes(3).toString('hex').slice(0, 4)}`;
      if (!(await this.jobs.slugExists(candidate))) return candidate;
    }
    return `${base}-${randomBytes(6).toString('hex')}`;
  }
}

@Injectable()
export class UpdateJobUseCase {
  constructor(private readonly access: JobAccess, private readonly jobs: JobsRepository, private readonly clock: Clock) {}

  async execute(userId: string, jobId: string, input: SaveJob): Promise<Job> {
    const job = await this.access.requireJob(userId, jobId);
    if (job.status === 'FILLED') throw jobFilled();
    if (job.status === 'OPEN' && input.closesAt && input.closesAt < watDate(this.clock.now())) throw closingDateInPast();
    return toJobView(await this.jobs.update(jobId, input));
  }
}

/** Publish, pause, close, reopen or mark filled. Other modules react to `jobs.status_changed`. */
@Injectable()
export class ChangeJobStatusUseCase {
  constructor(
    private readonly access: JobAccess,
    private readonly jobs: JobsRepository,
    private readonly events: EventBus,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly identity: IdentityFacade,
  ) {}

  async execute(userId: string, jobId: string, { status: to }: ChangeJobStatus): Promise<Job> {
    const job = await this.access.requireJob(userId, jobId);
    if (job.status === to) return toJobView(job);
    if (!canMoveJob(job.status, to)) throw illegalJobMove(job.status, to);
    // Publishing puts the school in front of teachers: the person doing it must be verified (decision 17).
    if (to === 'OPEN') await this.identity.requireVerified(userId);
    const now = this.clock.now();
    if (to === 'OPEN' && job.closesAt && job.closesAt < watDate(now)) throw closingDateInPast();
    // The change and its event are saved together (or not at all).
    const updated = await this.uow.run(async () => {
      // postedAt is set on first publish and kept afterwards (it orders the jobs board).
      const saved = await this.jobs.setStatus(jobId, to, to === 'OPEN' && !job.postedAt ? now : undefined);
      await this.events.publish(createEvent('jobs.status_changed', { jobId, schoolId: job.schoolId, from: job.status, to, actorUserId: userId }));
      return saved;
    });
    return toJobView(updated);
  }
}
