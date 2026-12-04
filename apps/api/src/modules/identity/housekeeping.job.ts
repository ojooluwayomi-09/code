import { Injectable, Logger } from '@nestjs/common';
import { InjectConfig, type AppConfig } from '../../core/config/config.module';
import { IntervalJob } from '../../core/jobs/interval-job';
import { Clock } from '../../core/time/clock';
import { AuthTokensRepository } from './infrastructure/auth-tokens.repository';
import { OtpRepository } from './infrastructure/otp.repository';
import { SessionsRepository } from './infrastructure/sessions.repository';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deletes sign-in leftovers nobody can use any more, so these tables don't grow forever (and hold less personal data). */
@Injectable()
export class IdentityHousekeepingJob extends IntervalJob {
  static readonly KEEP_DAYS = { phoneCodes: 2, links: 7, sessions: 7 } as const;
  protected readonly everyMs = 6 * 60 * 60 * 1000;
  protected readonly log = new Logger(IdentityHousekeepingJob.name);

  constructor(
    @InjectConfig() config: AppConfig,
    private readonly otps: OtpRepository,
    private readonly tokens: AuthTokensRepository,
    private readonly sessions: SessionsRepository,
    private readonly clock: Clock,
  ) {
    super(config);
  }

  async run(): Promise<number> {
    const now = this.clock.now().getTime();
    const k = IdentityHousekeepingJob.KEEP_DAYS;
    const [codes, links, sessions] = await Promise.all([
      this.otps.deleteCreatedBefore(new Date(now - k.phoneCodes * DAY_MS)),
      this.tokens.deleteExpiredBefore(new Date(now - k.links * DAY_MS)),
      this.sessions.deleteEndedBefore(new Date(now - k.sessions * DAY_MS)),
    ]);
    const total = codes + links + sessions;
    if (total) this.log.log(`Removed ${codes} phone code(s), ${links} expired link(s), ${sessions} ended session(s)`);
    return total;
  }
}
