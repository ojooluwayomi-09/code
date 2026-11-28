import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConfig, type AppConfig } from '../config/config.module';
import { PrismaService } from '../database/prisma.service';

export const OUTBOX_CONFIG = {
  batchSize: 50,
  /** After this many failures an event is parked for a human to look at (lastError says why). */
  maxAttempts: 10,
} as const;

/**
 * Delivers recorded domain events to in-process listeners.
 * - Polls every OUTBOX_POLL_MS; `FOR UPDATE SKIP LOCKED` lets several API instances share the work safely.
 * - Runs in the HTTP process only (ROLE=http), because that is where the listeners are registered.
 *   When listeners move to the worker (Phase 3, BullMQ), move the relay with them.
 */
@Injectable()
export class OutboxRelay implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(OutboxRelay.name);
  private timer: NodeJS.Timeout | null = null;
  private draining = false;

  constructor(private readonly prisma: PrismaService, private readonly emitter: EventEmitter2, @InjectConfig() private readonly config: AppConfig) {}

  onApplicationBootstrap(): void {
    if (this.config.ROLE !== 'http' || this.config.OUTBOX_POLL_MS === 0) return;
    this.timer = setInterval(() => void this.drain(), this.config.OUTBOX_POLL_MS);
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Delivers one batch. Returns how many events were delivered. */
  async drain(): Promise<number> {
    if (this.draining) return 0;
    this.draining = true;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{ id: string; event: unknown }[]>`
          SELECT id, event FROM "OutboxEvent"
          WHERE "publishedAt" IS NULL AND attempts < ${OUTBOX_CONFIG.maxAttempts}
          ORDER BY id
          LIMIT ${OUTBOX_CONFIG.batchSize}
          FOR UPDATE SKIP LOCKED`;
        let delivered = 0;
        for (const row of rows) {
          const event = row.event as { name: string };
          try {
            // `id` lets listeners ignore a repeat delivery (delivery is at-least-once).
            await this.emitter.emitAsync(event.name, { ...event, id: row.id });
            await tx.outboxEvent.update({ where: { id: row.id }, data: { publishedAt: new Date(), attempts: { increment: 1 } } });
            delivered++;
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            this.log.error(`Listener failed for ${event.name} (${row.id}): ${message}`);
            await tx.outboxEvent.update({ where: { id: row.id }, data: { attempts: { increment: 1 }, lastError: message.slice(0, 1000) } });
          }
        }
        return delivered;
      }, { timeout: 30_000 });
    } catch (err) {
      this.log.error(`Outbox drain failed: ${err instanceof Error ? err.message : String(err)}`);
      return 0;
    } finally {
      this.draining = false;
    }
  }
}
