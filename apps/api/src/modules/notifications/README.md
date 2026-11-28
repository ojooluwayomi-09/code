# notifications

**Purpose:** alerts. In-app (the bell) for everything, email for most things, and SMS only for the moments that matter (decision 13).

## How it works
1. **Listen:** `AlertListeners` listens to other modules' events and decides who hears what.
2. **Queue:** `NotifyService.notify(event, kind, userIds, data, link)`:
   - writes one in-app row per person
   - queues EMAIL/SMS rows when the kind uses them (`CHANNELS` in `notifications.config.ts`), the person hasn't switched them off, and we have their address
3. **Send:** `NotificationDispatcher` sends queued email/SMS every few seconds. Failures retry after 1, 2, 4 and 8 minutes, then are marked `FAILED`; the in-app alert still exists. Postgres is the queue (`FOR UPDATE SKIP LOCKED`).
4. **No duplicates:** every row has `dedupeKey = <eventId>:<userId>:<channel>`, so a repeat delivery of an event (the outbox is at-least-once) creates nothing new.

## Who hears what
| Event | Alert | To | Channels |
|---|---|---|---|
| `applications.submitted` | APPLICATION_RECEIVED | school team | in-app, email |
| `applications.status_changed` (school acts) | APPLICATION_VIEWED / SHORTLISTED / **INTERVIEW_INVITE** / **OFFER** / **HIRED** / NOT_SELECTED | teacher | in-app; email except "viewed"; **SMS for interview, offer, hired** |
| `applications.status_changed` (teacher acts) | **HIRED** (offer accepted) / WITHDRAWN | school team | in-app; hired also email + SMS |
| `jobs.status_changed` DRAFT→OPEN | NEW_MATCHING_JOB | up to 50 best-matching teachers (`MatchingFacade`) | in-app, email |
| `verification.teacher_checks_changed` | CHECK_APPROVED / CHECK_REJECTED / BADGE_EARNED | teacher | in-app; email for rejected and badge |
| `schools.verification_decided` | SCHOOL_VERIFIED / SCHOOL_NOT_VERIFIED | school team | in-app, email |

The wording lives in `notifications.templates.ts` (SMS ≤ 160 characters, tested), and the email layout in `email-layout.ts`.

## HTTP routes (`packages/contracts/src/notifications`)
`GET /notifications` (latest 50 + unread count) · `GET /notifications/unread-count` · `POST /notifications/read` · `GET`/`PUT /notifications/preferences` `{ email, sms }`. Alerts go to the account's **confirmed** email and **verified** phone (identity, [ADR 0012](../../../../../docs/adr/0012-email-google-sign-in-phone-verification.md)); unconfirmed addresses get in-app alerts only.

## Providers
- **Email:** `EMAIL_PORT` (`integrations/email`): `mailpit` in development (read at http://localhost:8035), `resend` in production, `console` for tests.
- **SMS:** `SMS_PORT`: `console` in development (printed in the API log), `termii` in production.

## Owned tables (`prisma/schema/notifications.prisma`)
Notification, NotificationPreference

## Depends on
`identity` (contacts), `schools` (team members, names), `jobs` (titles), `teachers` (names), `matching` (who to tell about a new job).

## Not yet
- **Quiet hours** for SMS.
- **WhatsApp:** after Meta business verification.
- **Messages and interview reminders:** come with those slices.
