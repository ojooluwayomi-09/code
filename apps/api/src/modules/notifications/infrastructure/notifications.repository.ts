import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service';

export interface NewNotification {
  userId: string;
  channel: 'IN_APP' | 'EMAIL' | 'SMS';
  kind: string;
  title: string;
  body: string;
  link: string | null;
  address: string | null;
  dedupeKey: string;
  status: 'SENT' | 'PENDING';
  sentAt: Date | null;
}

export interface PendingDelivery {
  id: string;
  channel: 'EMAIL' | 'SMS';
  address: string;
  title: string;
  body: string;
  link: string | null;
  kind: string;
  attempts: number;
}

@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Inserts, silently skipping any dedupeKey already present (a repeat delivery of the same event). */
  async addMany(rows: NewNotification[]): Promise<number> {
    if (rows.length === 0) return 0;
    return (await this.prisma.notification.createMany({ data: rows, skipDuplicates: true })).count;
  }

  async listInApp(userId: string, limit: number) {
    return this.prisma.notification.findMany({
      where: { userId, channel: 'IN_APP' }, orderBy: { createdAt: 'desc' }, take: limit,
      select: { id: true, kind: true, title: true, body: true, link: true, createdAt: true, readAt: true },
    });
  }

  countUnread(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, channel: 'IN_APP', readAt: null } });
  }

  async markAllRead(userId: string, at: Date): Promise<void> {
    await this.prisma.notification.updateMany({ where: { userId, channel: 'IN_APP', readAt: null }, data: { readAt: at } });
  }

  async preferences(userIds: string[]): Promise<Map<string, { emailEnabled: boolean; smsEnabled: boolean }>> {
    const rows = userIds.length ? await this.prisma.notificationPreference.findMany({ where: { userId: { in: userIds } } }) : [];
    return new Map(rows.map((r) => [r.userId, { emailEnabled: r.emailEnabled, smsEnabled: r.smsEnabled }]));
  }

  async setPreferences(userId: string, emailEnabled: boolean, smsEnabled: boolean): Promise<void> {
    await this.prisma.notificationPreference.upsert({ where: { userId }, create: { userId, emailEnabled, smsEnabled }, update: { emailEnabled, smsEnabled } });
  }

  /**
   * Claims due email/SMS deliveries and hands each to `send` inside one transaction
   * (FOR UPDATE SKIP LOCKED: several API instances never send the same one twice).
   */
  async processDue(batch: number, now: Date, send: (d: PendingDelivery) => Promise<{ ok: true } | { ok: false; error: string }>, retryDelayMs: (attempts: number) => number, maxAttempts: number): Promise<{ sent: number; failed: number }> {
    return this.prisma.$transaction(async (tx) => {
      const due = await tx.$queryRaw<PendingDelivery[]>`
        SELECT id, channel, address, title, body, link, kind, attempts FROM "Notification"
        WHERE status = 'PENDING' AND "nextAttemptAt" <= ${now}
        ORDER BY "nextAttemptAt" LIMIT ${batch} FOR UPDATE SKIP LOCKED`;
      let sent = 0, failed = 0;
      for (const d of due) {
        const r = await send(d);
        const attempts = d.attempts + 1;
        if (r.ok) {
          await tx.notification.update({ where: { id: d.id }, data: { status: 'SENT', sentAt: new Date(), attempts } });
          sent++;
        } else {
          const giveUp = attempts >= maxAttempts;
          await tx.notification.update({
            where: { id: d.id },
            data: { attempts, lastError: r.error.slice(0, 500), status: giveUp ? 'FAILED' : 'PENDING', nextAttemptAt: new Date(now.getTime() + retryDelayMs(attempts)) },
          });
          failed++;
        }
      }
      return { sent, failed };
    }, { timeout: 60_000 });
  }
}
