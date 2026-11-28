# notifications (web feature)

**Purpose:** the bell with an unread count (in the teacher, school and admin headers), the `/notifications` page, and alert settings (email/SMS switches) on `/account`. Alerts go to the confirmed account email and the verified phone.
**Talks to:** API `notifications` module via `notificationRoutes`.

- `index.ts` → `NotificationList`, `MarkAllRead` (client), `AlertSettings` (client)
- `server/index.ts` → `getNotifications`, `getUnreadCount`, `getAlertPreferences`, `NotificationBell`
