import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { needsUnreadReminder, UNREAD_REMINDER_MINUTES } from '@r2t/domain';
import { InjectConfig, type AppConfig } from '../../core/config/config.module';
import { UnitOfWork } from '../../core/database/unit-of-work';
import { createEvent, EventBus } from '../../core/events/event-bus';
import { Clock } from '../../core/time/clock';
import { ConversationsRepository } from './infrastructure/conversations.repository';
import { MESSAGING_CONFIG } from './messaging.config';
import type { Side } from './messaging.types';

/**
 * Every minute: anyone with a message unread for 10+ minutes gets one reminder (bell + email, via notifications).
 * Recording the reminder and its event happen together, so a restart never sends it twice.
 */
@Injectable()
export class UnreadReminderJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(UnreadReminderJob.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly conversations: ConversationsRepository,
    private readonly events: EventBus,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    @InjectConfig() private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.ROLE !== 'http' || this.config.OUTBOX_POLL_MS === 0) return;
    this.timer = setInterval(() => void this.run().catch((e: unknown) => this.log.error(String(e))), MESSAGING_CONFIG.reminderCheckEveryMs);
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async run(): Promise<number> {
    const now = this.clock.now();
    const candidates = await this.conversations.recentlyActive(
      new Date(now.getTime() - MESSAGING_CONFIG.reminderLookbackHours * 3_600_000),
      new Date(now.getTime() - UNREAD_REMINDER_MINUTES * 60_000),
    );
    let sent = 0;
    for (const c of candidates) {
      const sides: [Side, Date | null, Date | null, Date | null][] = [
        ['TEACHER', c.lastSchoolMessageAt, c.teacherLastReadAt, c.teacherRemindedAt],
        ['SCHOOL', c.lastTeacherMessageAt, c.schoolLastReadAt, c.schoolRemindedAt],
      ];
      for (const [side, lastIncomingAt, lastReadAt, lastRemindedAt] of sides) {
        if (!needsUnreadReminder({ lastIncomingAt, lastReadAt, lastRemindedAt, now })) continue;
        await this.uow.run(async () => {
          await this.conversations.markReminded(c.id, side, now);
          await this.events.publish(createEvent('messaging.unread_reminder', {
            conversationId: c.id, applicationId: c.applicationId, jobId: c.jobId, schoolId: c.schoolId, teacherId: c.teacherId, recipientSide: side,
          }));
        });
        sent++;
      }
    }
    return sent;
  }
}
