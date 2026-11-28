import { Injectable } from '@nestjs/common';
import type { ApplyToJob, TeacherApplication } from '@r2t/contracts';
import { applyBlockers } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { IdentityFacade } from '../../identity';
import { JobsFacade } from '../../jobs';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { alreadyApplied, jobNotAccepting, profileIncomplete } from '../applications.errors';
import { toTeacherView } from '../applications.mapper';
import { ApplicationsRepository } from '../infrastructure/applications.repository';

@Injectable()
export class ApplyUseCase {
  constructor(
    private readonly applications: ApplicationsRepository,
    private readonly jobs: JobsFacade,
    private readonly schools: SchoolsFacade,
    private readonly teachers: TeachersFacade,
    private readonly events: EventBus,
    private readonly uow: UnitOfWork,
    private readonly identity: IdentityFacade,
  ) {}

  async execute(teacherId: string, input: ApplyToJob): Promise<TeacherApplication> {
    await this.identity.requireVerified(teacherId); // confirmed email + verified phone (decision 17)
    const job = await this.jobs.summaryBySlug(input.jobSlug);
    if (!job || !job.acceptingApplications) throw jobNotAccepting();
    const blockers = applyBlockers(await this.teachers.applyReadiness(teacherId));
    if (blockers.length) throw profileIncomplete(blockers);
    if (await this.applications.exists(job.id, teacherId)) throw alreadyApplied();

    const created = await this.uow.run(async () => {
      const app = await this.applications.create({ jobId: job.id, schoolId: job.schoolId, teacherId, coverNote: input.coverNote || null });
      await this.events.publish(createEvent('applications.submitted', { applicationId: app.id, jobId: job.id, teacherId, schoolId: job.schoolId }));
      return app;
    }).catch((err: unknown) => {
      // Two clicks at once: the unique (jobId, teacherId) index wins.
      if ((err as { code?: string }).code === 'P2002') throw alreadyApplied();
      throw err;
    });
    const school = (await this.schools.publicSummaries([job.schoolId])).get(job.schoolId);
    return toTeacherView(created, job, school?.name ?? 'School');
  }
}

/** The teacher's tracker: every application, most recently updated first. */
@Injectable()
export class ListMyApplicationsUseCase {
  constructor(private readonly applications: ApplicationsRepository, private readonly jobs: JobsFacade, private readonly schools: SchoolsFacade) {}

  async execute(teacherId: string): Promise<TeacherApplication[]> {
    const apps = await this.applications.listForTeacher(teacherId);
    const jobs = await this.jobs.summaries(apps.map((a) => a.jobId));
    const schools = await this.schools.publicSummaries([...jobs.values()].map((j) => j.schoolId));
    return apps.flatMap((a) => {
      const job = jobs.get(a.jobId);
      return job ? [toTeacherView(a, job, schools.get(job.schoolId)?.name ?? 'School')] : [];
    });
  }
}
