import { Injectable } from '@nestjs/common';
import type { ApplicationStatus } from '@r2t/contracts';
import { checkTransition, type PipelineActor } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { applicationNotFound, illegalMove, staleApplication } from '../applications.errors';
import { ApplicationsRepository } from '../infrastructure/applications.repository';
import { ApplicationAccess } from './access';

/**
 * Every move in the pipeline goes through here (ARCHITECTURE §5.3).
 * The caller acts as TEACHER if it's their application, otherwise as SCHOOL (if allowed for that school).
 * Legality comes from packages/domain/application-pipeline.
 */
@Injectable()
export class TransitionApplicationUseCase {
  constructor(
    private readonly access: ApplicationAccess,
    private readonly applications: ApplicationsRepository,
    private readonly events: EventBus,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(userId: string, applicationId: string, to: ApplicationStatus): Promise<{ id: string; status: ApplicationStatus }> {
    const app = await this.applications.findById(applicationId);
    if (!app) throw applicationNotFound();
    let actor: PipelineActor;
    if (app.teacherId === userId) actor = 'TEACHER';
    else {
      await this.access.requireSchool(userId, app.schoolId);
      actor = 'SCHOOL';
    }
    if (!checkTransition(app.status, to, actor).ok) throw illegalMove();

    await this.uow.run(async () => {
      if (!(await this.applications.move(app.id, app.status, to, actor, userId))) throw staleApplication();
      await this.events.publish(createEvent('applications.status_changed', {
        applicationId: app.id, jobId: app.jobId, teacherId: app.teacherId, schoolId: app.schoolId, from: app.status, to, actorUserId: userId,
      }));
    });
    return { id: app.id, status: to };
  }
}
