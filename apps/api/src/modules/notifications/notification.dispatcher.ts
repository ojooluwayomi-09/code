import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { InjectConfig, type AppConfig } from '../../core/config/config.module';
import { Clock } from '../../core/time/clock';
import { EMAIL_PORT, SMS_PORT, type EmailPort, type SmsPort } from '../../integrations';
import { NotificationsRepository, type PendingDelivery } from './infrastructure/notifications.repository';
import { NOTIFICATIONS_CONFIG } from './notifications.config';
import { renderEmail } from './email-layout';

/**
 * Sends queued email and SMS every few seconds, retrying failures with back-off (1, 2, 4, 8… minutes).
 * Postgres is the queue for now (FOR UPDATE SKIP LOCKED); BullMQ can replace this later without touching listeners.
 */
@Injectable()
export class NotificationDispatcher implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(NotificationDispatcher.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly repo: NotificationsRepository,
    @Inject(EMAIL_PORT) private readonly email: EmailPort,
    @Inject(SMS_PORT) private readonly sms: SmsPort,
    private readonly clock: Clock,
    @InjectConfig() private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.ROLE !== 'http' || this.config.OUTBOX_POLL_MS === 0) return;
    this.timer = setInterval(() => void this.tick(), Math.max(this.config.OUTBOX_POLL_MS * 3, 2000));
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(): Promise<{ sent: number; failed: number }> {
    if (this.running) return { sent: 0, failed: 0 };
    this.running = true;
    try {
      const r = await this.repo.processDue(
        NOTIFICATIONS_CONFIG.batchSize, this.clock.now(), (d) => this.deliver(d),
        (attempts) => NOTIFICATIONS_CONFIG.retryBaseMs * 2 ** (attempts - 1), NOTIFICATIONS_CONFIG.maxAttempts,
      );
      if (r.failed) this.log.warn(`${r.failed} alert(s) failed to send; will retry`);
      return r;
    } catch (err) {
      this.log.error(`Dispatch failed: ${err instanceof Error ? err.message : String(err)}`);
      return { sent: 0, failed: 0 };
    } finally {
      this.running = false;
    }
  }

  private async deliver(d: PendingDelivery): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      if (d.channel === 'SMS') await this.sms.send(d.address, d.body);
      else await this.email.send({ to: d.address, ...renderEmail(d, this.config.WEB_ORIGIN) });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
}
