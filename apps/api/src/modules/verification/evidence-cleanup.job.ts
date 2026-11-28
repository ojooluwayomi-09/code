import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { InjectConfig, type AppConfig } from '../../core/config/config.module';
import { Clock } from '../../core/time/clock';
import { MediaFacade } from '../media';
import { ChecksRepository } from './infrastructure/checks.repository';
import { VERIFICATION_CONFIG } from './verification.config';

/**
 * ADR 0006 / NDPA: deletes ID, degree and TRCN images 90 days after the review decision.
 * The decision (verified or not) is kept; only the file goes. Runs hourly in the API process.
 */
@Injectable()
export class EvidenceCleanupJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(EvidenceCleanupJob.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly checks: ChecksRepository, private readonly media: MediaFacade, private readonly clock: Clock, @InjectConfig() private readonly config: AppConfig) {}

  onApplicationBootstrap(): void {
    if (this.config.ROLE !== 'http' || this.config.OUTBOX_POLL_MS === 0) return;
    this.timer = setInterval(() => void this.run().catch((e: unknown) => this.log.error(String(e))), VERIFICATION_CONFIG.cleanupEveryMs);
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async run(): Promise<number> {
    const due = await this.checks.dueForEvidenceDeletion(this.clock.now(), 100);
    for (const c of due) {
      await this.media.release(c.evidenceAssetId);
      await this.checks.clearEvidence(c.id);
    }
    if (due.length) this.log.log(`Deleted ${due.length} verification document(s) past their retention date`);
    return due.length;
  }
}
