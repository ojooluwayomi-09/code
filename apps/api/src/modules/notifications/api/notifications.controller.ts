import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import { notificationRoutes as routes, type NotificationPreferences } from '@r2t/contracts';
import { Clock } from '../../../core/time/clock';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, type AuthUser } from '../../../core/security';
import { NotificationsRepository } from '../infrastructure/notifications.repository';
import { NOTIFICATIONS_CONFIG } from '../notifications.config';

/** Thin enough that use cases would only forward calls; reads/writes are the user's own rows. */
@Controller()
export class NotificationsController {
  constructor(private readonly repo: NotificationsRepository, private readonly clock: Clock) {}

  @Get(routes.list.path)
  async list(@CurrentUser() user: AuthUser) {
    const [rows, unread] = await Promise.all([this.repo.listInApp(user.id, NOTIFICATIONS_CONFIG.listLimit), this.repo.countUnread(user.id)]);
    return {
      unread,
      items: rows.map((r) => ({ ...r, kind: r.kind as never, createdAt: r.createdAt.toISOString(), readAt: r.readAt?.toISOString() ?? null })),
    };
  }

  @Get(routes.unreadCount.path)
  async unread(@CurrentUser() user: AuthUser) {
    return { unread: await this.repo.countUnread(user.id) };
  }

  @Post(routes.markAllRead.path)
  @HttpCode(200)
  async read(@CurrentUser() user: AuthUser): Promise<{ ok: true }> {
    await this.repo.markAllRead(user.id, this.clock.now());
    return { ok: true };
  }

  @Get(routes.preferences.path)
  async prefs(@CurrentUser() user: AuthUser): Promise<NotificationPreferences> {
    const p = (await this.repo.preferences([user.id])).get(user.id);
    return { email: p?.emailEnabled ?? true, sms: p?.smsEnabled ?? true };
  }

  @Put(routes.setPreferences.path)
  async setPrefs(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.setPreferences.body)) body: NotificationPreferences): Promise<NotificationPreferences> {
    await this.repo.setPreferences(user.id, body.email, body.sms);
    return body;
  }
}
