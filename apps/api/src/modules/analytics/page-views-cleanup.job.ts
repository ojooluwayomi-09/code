import { Injectable, Logger } from '@nestjs/common';
import { InjectConfig, type AppConfig } from '../../core/config/config.module';
import { IntervalJob } from '../../core/jobs/interval-job';
import { Clock } from '../../core/time/clock';
import { PageViewsRepository } from './infrastructure/page-views.repository';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Keeps 400 days of page views: dashboards use the last 7/30 days; job totals therefore cover about 13 months. */
@Injectable()
export class PageViewsCleanupJob extends IntervalJob {
  static readonly KEEP_DAYS = 400;
  protected readonly everyMs = 24 * 60 * 60 * 1000;
  protected readonly log = new Logger(PageViewsCleanupJob.name);

  constructor(@InjectConfig() config: AppConfig, private readonly views: PageViewsRepository, private readonly clock: Clock) {
    super(config);
  }

  async run(): Promise<number> {
    const count = await this.views.deleteBefore(new Date(this.clock.now().getTime() - PageViewsCleanupJob.KEEP_DAYS * DAY_MS));
    if (count) this.log.log(`Deleted ${count} page view(s) older than ${PageViewsCleanupJob.KEEP_DAYS} days`);
    return count;
  }
}
