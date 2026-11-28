import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { dueReminder } from '@r2t/domain';
import { InjectConfig, type AppConfig } from '../../core/config/config.module';
import { UnitOfWork } from '../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../core/events/event-bus';
import { Clock } from '../../core/time/clock';
import { InterviewsRepository } from './infrastructure/interviews.repository';

/** Every minute: reminders 24 hours and 1 hour before booked interviews (each sent once, recorded with its event). */
@Injectable()
export class InterviewReminderJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(InterviewReminderJob.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly interviews: InterviewsRepository, private readonly events: EventBus, private readonly uow: UnitOfWork, private readonly clock: Clock, @InjectConfig() private readonly config: AppConfig) {}

  onApplicationBootstrap(): void {
    if (this.config.ROLE !== 'http' || this.config.OUTBOX_POLL_MS === 0) return;
    this.timer = setInterval(() => void this.run().catch((e: unknown) => this.log.error(String(e))), 60_000);
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async run(): Promise<number> {
    const now = this.clock.now();
    const soon = await this.interviews.bookedStartingBetween(now, new Date(now.getTime() + 24 * 3_600_000));
    let sent = 0;
    for (const r of soon) {
      const kind = dueReminder({ startsAt: r.bookedStartsAt!, now, sent24h: r.reminded24hAt !== null, sent1h: r.reminded1hAt !== null });
      if (!kind) continue;
      await this.uow.run(async () => {
        await this.interviews.markReminded(r.id, kind, now);
        await this.events.publish(createEvent('scheduling.interview_reminder', {
          interviewId: r.id, applicationId: r.applicationId, jobId: r.jobId, schoolId: r.schoolId, teacherId: r.teacherId, startsAt: r.bookedStartsAt!.toISOString(), kind,
        }));
      });
      sent++;
    }
    return sent;
  }
}
