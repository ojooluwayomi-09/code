import { Injectable } from '@nestjs/common';
import type { ApplicationCounts, ApplicationNote, CandidateDetail, CandidateSummary } from '@r2t/contracts';
import { canSeeContact, nextStatuses } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { IdentityFacade } from '../../identity';
import { JobsFacade } from '../../jobs';
import { TeachersFacade } from '../../teachers';
import { applicationNotFound, jobNotFoundForCandidates } from '../applications.errors';
import { toNoteView, toTimeline } from '../applications.mapper';
import { ApplicationsRepository } from '../infrastructure/applications.repository';
import { ApplicationAccess } from './access';

/** All candidates for one job, in the order they applied. */
@Injectable()
export class ListCandidatesUseCase {
  constructor(
    private readonly access: ApplicationAccess,
    private readonly applications: ApplicationsRepository,
    private readonly jobs: JobsFacade,
    private readonly teachers: TeachersFacade,
  ) {}

  async execute(userId: string, jobId: string): Promise<CandidateSummary[]> {
    const job = await this.jobs.summary(jobId);
    if (!job) throw jobNotFoundForCandidates();
    await this.access.requireSchool(userId, job.schoolId, jobNotFoundForCandidates);
    const apps = await this.applications.listForJob(jobId);
    const cards = await this.teachers.candidateCards(apps.map((a) => a.teacherId));
    return apps.flatMap((a) => {
      const teacher = cards.get(a.teacherId);
      return teacher
        ? [{ id: a.id, status: a.status, appliedAt: a.createdAt.toISOString(), coverNote: a.coverNote, noteCount: a.noteCount, teacher }]
        : [];
    });
  }
}

@Injectable()
export class CountApplicationsUseCase {
  constructor(private readonly access: ApplicationAccess, private readonly applications: ApplicationsRepository) {}

  async execute(userId: string, schoolId: string): Promise<ApplicationCounts> {
    await this.access.requireSchool(userId, schoolId);
    return { counts: await this.applications.countsForSchool(schoolId) };
  }
}

/** One candidate in full. Opening a new application marks it VIEWED so the teacher knows. */
@Injectable()
export class GetCandidateUseCase {
  constructor(
    private readonly access: ApplicationAccess,
    private readonly applications: ApplicationsRepository,
    private readonly jobs: JobsFacade,
    private readonly teachers: TeachersFacade,
    private readonly identity: IdentityFacade,
    private readonly events: EventBus,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(userId: string, applicationId: string): Promise<CandidateDetail> {
    let app = await this.access.requireForSchool(userId, applicationId);
    if (app.status === 'APPLIED') {
      await this.uow.run(async () => {
        if (await this.applications.move(app.id, 'APPLIED', 'VIEWED', 'SCHOOL', userId)) {
          await this.events.publish(createEvent('applications.status_changed', {
            applicationId: app.id, jobId: app.jobId, teacherId: app.teacherId, schoolId: app.schoolId, from: 'APPLIED', to: 'VIEWED', actorUserId: userId,
          }));
        }
      });
      app = (await this.applications.findById(applicationId)) ?? app;
    }

    const [job, teacher, notes] = await Promise.all([
      this.jobs.summary(app.jobId),
      this.teachers.profileForApplication(app.teacherId),
      this.applications.listNotes(app.id),
    ]);
    if (!job || !teacher) throw applicationNotFound();
    const contactPhone = canSeeContact(app.status) ? ((await this.identity.getUserSummary(app.teacherId))?.phone ?? null) : null;

    return {
      id: app.id,
      status: app.status,
      appliedAt: app.createdAt.toISOString(),
      coverNote: app.coverNote,
      job: { id: job.id, slug: job.slug, title: job.title },
      teacher,
      contactPhone,
      timeline: toTimeline(app),
      notes: notes.map((n) => toNoteView(n, userId)),
      nextActions: nextStatuses(app.status, 'SCHOOL').filter((s) => s !== 'VIEWED'),
    };
  }
}

/** Private team notes on a candidate. */
@Injectable()
export class AddNoteUseCase {
  constructor(private readonly access: ApplicationAccess, private readonly applications: ApplicationsRepository) {}

  async execute(userId: string, applicationId: string, body: string): Promise<ApplicationNote[]> {
    const app = await this.access.requireForSchool(userId, applicationId);
    await this.applications.addNote(app.id, userId, body);
    return (await this.applications.listNotes(app.id)).map((n) => toNoteView(n, userId));
  }
}
