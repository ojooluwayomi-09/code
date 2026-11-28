import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { JobStatusChangedV1, SystemReason } from '@r2t/contracts';
import { checkTransition } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { ApplicationsRepository } from '../infrastructure/applications.repository';

const REASON: Partial<Record<JobStatusChangedV1['payload']['to'], SystemReason>> = { CLOSED: 'JOB_CLOSED', FILLED: 'JOB_FILLED' };

/**
 * When a job closes or is filled, everyone still waiting is politely declined, so no teacher is left hanging.
 * Idempotent: delivery is at-least-once, and `move` only succeeds from the status we read.
 */
@Injectable()
export class JobClosedListener {
  private readonly log = new Logger(JobClosedListener.name);

  constructor(private readonly applications: ApplicationsRepository, private readonly events: EventBus, private readonly uow: UnitOfWork) {}

  @OnEvent('jobs.status_changed', { promisify: true, suppressErrors: false })
  async onJobStatusChanged(event: JobStatusChangedV1): Promise<void> {
    const reason = REASON[event.payload.to];
    if (!reason) return;
    const ids = await this.applications.openIdsForJob(event.payload.jobId);
    for (const id of ids) {
      await this.uow.run(async () => {
        const app = await this.applications.findById(id);
        // Re-check: it may have moved since we listed it (e.g. hired a moment ago). Hired stays hired.
        if (!app || !checkTransition(app.status, 'REJECTED', 'SYSTEM').ok) return;
        if (!(await this.applications.move(app.id, app.status, 'REJECTED', 'SYSTEM', null, reason))) return;
        await this.events.publish(createEvent('applications.status_changed', {
          applicationId: app.id, jobId: app.jobId, teacherId: app.teacherId, schoolId: app.schoolId, from: app.status, to: 'REJECTED', actorUserId: null,
        }));
      });
    }
    if (ids.length) this.log.log(`Declined ${ids.length} open application(s): job ${event.payload.jobId} ${event.payload.to.toLowerCase()}`);
  }
}
