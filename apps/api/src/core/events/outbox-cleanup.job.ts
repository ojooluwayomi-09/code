import { Injectable, Logger } from '@nestjs/common';
import { InjectConfig, type AppConfig } from '../config/config.module';
import { PrismaService } from '../database/prisma.service';
import { IntervalJob } from '../jobs/interval-job';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Keeps the outbox small: delivered events are deleted after 14 days (kept that long for debugging).
 * Undelivered or parked events are never deleted here, so a human can still look at them.
 */
@Injectable()
export class OutboxCleanupJob extends IntervalJob {
  static readonly KEEP_DELIVERED_DAYS = 14;
  protected readonly everyMs = 6 * 60 * 60 * 1000;
  protected readonly log = new Logger(OutboxCleanupJob.name);

  constructor(@InjectConfig() config: AppConfig, private readonly prisma: PrismaService) {
    super(config);
  }

  async run(now: Date = new Date()): Promise<number> {
    const before = new Date(now.getTime() - OutboxCleanupJob.KEEP_DELIVERED_DAYS * DAY_MS);
    const { count } = await this.prisma.outboxEvent.deleteMany({ where: { publishedAt: { lt: before } } });
    if (count) this.log.log(`Deleted ${count} delivered outbox event(s)`);
    return count;
  }
}
