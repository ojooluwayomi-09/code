import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { AnyDomainEvent, NotificationKind } from '@r2t/contracts';
import { Clock } from '../../core/time/clock';
import { IdentityFacade } from '../identity';
import { NotificationsRepository, type NewNotification } from './infrastructure/notifications.repository';
import { CHANNELS } from './notifications.config';
import { renderAlert, type AlertData } from './notifications.templates';

/** A stable ID for the event, so a repeat delivery creates no duplicate alerts. */
export const eventKey = (e: AnyDomainEvent): string =>
  e.id ?? createHash('sha256').update(`${e.name}|${e.occurredAt}|${JSON.stringify(e.payload)}`).digest('hex').slice(0, 32);

/**
 * Turns "this happened" into alerts: always in-app; email and SMS when the kind uses them (CHANNELS),
 * the person hasn't switched them off, and we have their address. Email/SMS are queued and sent by
 * NotificationDispatcher, so a slow provider never slows down the action that caused the alert.
 */
@Injectable()
export class NotifyService {
  constructor(private readonly repo: NotificationsRepository, private readonly identity: IdentityFacade, private readonly clock: Clock) {}

  async notify(event: AnyDomainEvent, kind: NotificationKind, userIds: readonly string[], data: AlertData, link: string | null): Promise<number> {
    const ids = [...new Set(userIds)];
    if (ids.length === 0) return 0;
    const [contacts, prefs] = await Promise.all([this.identity.contacts(ids), this.repo.preferences(ids)]);
    const msg = renderAlert(kind, data);
    const key = eventKey(event);
    const now = this.clock.now();
    const rule = CHANNELS[kind];
    const rows: NewNotification[] = [];
    for (const userId of ids) {
      const contact = contacts.get(userId);
      if (!contact) continue; // suspended or deleted account
      const pref = prefs.get(userId) ?? { emailEnabled: true, smsEnabled: true };
      const base = { userId, kind, title: msg.title, body: msg.body, link };
      rows.push({ ...base, channel: 'IN_APP', address: null, dedupeKey: `${key}:${userId}:IN_APP`, status: 'SENT', sentAt: now });
      if (rule.email && pref.emailEnabled && contact.email) {
        rows.push({ ...base, channel: 'EMAIL', address: contact.email, dedupeKey: `${key}:${userId}:EMAIL`, status: 'PENDING', sentAt: null });
      }
      if (rule.sms && pref.smsEnabled && msg.sms && contact.phone) {
        rows.push({ ...base, body: msg.sms, channel: 'SMS', address: contact.phone, dedupeKey: `${key}:${userId}:SMS`, status: 'PENDING', sentAt: null });
      }
    }
    return this.repo.addMany(rows);
  }
}
