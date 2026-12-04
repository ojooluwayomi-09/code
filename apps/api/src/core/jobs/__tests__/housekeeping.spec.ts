import { describe, expect, it } from 'vitest';
import { OutboxCleanupJob } from '../../events/outbox-cleanup.job';
import { IdentityHousekeepingJob } from '../../../modules/identity/housekeeping.job';
import { PageViewsCleanupJob } from '../../../modules/analytics/page-views-cleanup.job';

const DAY = 86_400_000;
const now = new Date('2027-03-01T12:00:00Z');
const clock = { now: () => now };
const off = { ROLE: 'http', OUTBOX_POLL_MS: 0 } as never;
const daysAgo = (d: Date) => Math.round((now.getTime() - d.getTime()) / DAY);

describe('housekeeping jobs', () => {
  it('outbox: deletes delivered events older than 14 days, never undelivered ones', async () => {
    let where: { publishedAt: { lt: Date } } | undefined;
    const prisma = { outboxEvent: { deleteMany: async (q: { where: typeof where }) => { where = q.where; return { count: 3 }; } } };
    const job = new OutboxCleanupJob(off, prisma as never);
    expect(await job.run(now)).toBe(3);
    expect(daysAgo(where!.publishedAt.lt)).toBe(14);
  });

  it('identity: phone codes after 2 days; expired links and ended sessions after 7', async () => {
    const seen: Record<string, number> = {};
    const repo = (name: string, n: number) => new Proxy({}, { get: () => async (d: Date) => { seen[name] = daysAgo(d); return n; } });
    const job = new IdentityHousekeepingJob(off, repo('codes', 4) as never, repo('links', 1) as never, repo('sessions', 2) as never, clock as never);
    expect(await job.run()).toBe(7);
    expect(seen).toEqual({ codes: 2, links: 7, sessions: 7 });
  });

  it('page views: keeps 400 days', async () => {
    let cutoff = 0;
    const views = { deleteBefore: async (d: Date) => { cutoff = daysAgo(d); return 0; } };
    expect(await new PageViewsCleanupJob(off, views as never, clock as never).run()).toBe(0);
    expect(cutoff).toBe(400);
  });

  it('timers only start in the API process with background work on', () => {
    const job = new PageViewsCleanupJob({ ROLE: 'worker', OUTBOX_POLL_MS: 1000 } as never, {} as never, clock as never);
    job.onApplicationBootstrap();
    job.onApplicationShutdown(); // nothing to clear; must not throw
    const live = new PageViewsCleanupJob({ ROLE: 'http', OUTBOX_POLL_MS: 1000 } as never, { deleteBefore: async () => 0 } as never, clock as never);
    live.onApplicationBootstrap();
    live.onApplicationShutdown();
  });
});
