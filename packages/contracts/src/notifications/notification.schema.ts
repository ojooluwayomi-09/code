import { z } from 'zod';
import { defineRoute } from '../common/route';

/** What happened. Wording and channels per kind live in the API's notifications config. */
export const NotificationKindSchema = z.enum([
  'APPLICATION_RECEIVED', 'APPLICATION_VIEWED', 'SHORTLISTED', 'INTERVIEW_INVITE', 'OFFER', 'HIRED', 'NOT_SELECTED', 'WITHDRAWN',
  'NEW_MATCHING_JOB', 'CHECK_APPROVED', 'CHECK_REJECTED', 'BADGE_EARNED', 'SCHOOL_VERIFIED', 'SCHOOL_NOT_VERIFIED', 'NEW_MESSAGE',
  'INTERVIEW_TIMES', 'INTERVIEW_BOOKED', 'INTERVIEW_CANCELLED', 'INTERVIEW_REMINDER',
  'REPORT_REVIEWED', 'CONTENT_HIDDEN', 'CONTENT_RESTORED',
]);
export type NotificationKind = z.infer<typeof NotificationKindSchema>;

export const NotificationSchema = z.object({
  id: z.string(),
  kind: NotificationKindSchema,
  title: z.string(),
  body: z.string(),
  /** Where tapping it goes, e.g. /teacher/applications. */
  link: z.string().nullable(),
  createdAt: z.string().datetime(),
  readAt: z.string().datetime().nullable(),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const NotificationListSchema = z.object({ items: z.array(NotificationSchema), unread: z.number().int() });

export const NotificationPreferencesSchema = z.object({
  /** Email for everything (needs an email address on the account). */
  email: z.boolean(),
  /** SMS only for the moments that matter: interview invite, offer, hired. */
  sms: z.boolean(),
});
export type NotificationPreferences = z.infer<typeof NotificationPreferencesSchema>;

export const notificationRoutes = {
  list: defineRoute({ method: 'GET', path: '/notifications', response: NotificationListSchema, auth: 'session' }),
  unreadCount: defineRoute({ method: 'GET', path: '/notifications/unread-count', response: z.object({ unread: z.number().int() }), auth: 'session' }),
  markAllRead: defineRoute({ method: 'POST', path: '/notifications/read', response: z.object({ ok: z.literal(true) }), auth: 'session' }),
  preferences: defineRoute({ method: 'GET', path: '/notifications/preferences', response: NotificationPreferencesSchema, auth: 'session' }),
  setPreferences: defineRoute({ method: 'PUT', path: '/notifications/preferences', body: NotificationPreferencesSchema, response: NotificationPreferencesSchema, auth: 'session' }),
};
