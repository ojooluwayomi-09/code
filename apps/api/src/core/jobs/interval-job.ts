import type { Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import type { AppConfig } from '../config/config.module';

/**
 * A background task that repeats on a timer inside the API process (ROLE=http), like the outbox relay.
 * Off when OUTBOX_POLL_MS=0 (tests). A failed run is logged and retried on the next tick.
 *
 *   @Injectable() class MyJob extends IntervalJob {
 *     protected readonly everyMs = 60_000;
 *     protected readonly log = new Logger(MyJob.name);
 *     constructor(@InjectConfig() config: AppConfig, ...) { super(config); }
 *     async run() { ...; return count; }
 *   }
 */
export abstract class IntervalJob implements OnApplicationBootstrap, OnApplicationShutdown {
  protected abstract readonly everyMs: number;
  protected abstract readonly log: Logger;
  private timer: NodeJS.Timeout | null = null;

  protected constructor(protected readonly config: AppConfig) {}

  /** Does one round of work; returns how many things it handled (for logs and tests). */
  abstract run(): Promise<number>;

  onApplicationBootstrap(): void {
    if (this.config.ROLE !== 'http' || this.config.OUTBOX_POLL_MS === 0) return;
    this.timer = setInterval(() => void this.run().catch((e: unknown) => this.log.error(String(e))), this.everyMs);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
