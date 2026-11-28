# messaging

**Purpose:** chat between a school's team and a teacher about an application. It refreshes by polling every few seconds (decision 14), with no live connection.

## Rules
- **One conversation per application.** Either the teacher or the school team (OWNER/ADMIN/RECRUITER) can open it. Schools can't message teachers who haven't applied.
- **Before the interview stage, phone numbers and emails in new messages are hidden:** they become "[contact hidden until interview]" (`maskContacts` in `packages/domain/messaging`). Only the masked text is stored. From INTERVIEW onward, nothing is hidden.
- **Read-only** once the application is REJECTED or WITHDRAWN. The history stays readable.
- **Unread state is kept per side;** the school team shares one. Sending counts as reading.
- **Unread reminder:** `UnreadReminderJob` runs every minute. Once a side's latest incoming message has been unread for 10+ minutes, it publishes `messaging.unread_reminder`, once per batch. The notifications module turns that into a "New message" bell alert and email.

## Public API (`index.ts`)
- `MessagingModule`.
- **`MessagingFacade`** (for `moderation`): `messageForReport` (only for people in the conversation), `setRemoved` / `isRemoved`. A removed message (`removedAt`) shows as `MESSAGE_REMOVED_TEXT` with `removed: true`; the text is kept for the record.

## HTTP routes (`packages/contracts/src/messaging`)
| Route | Use case |
|---|---|
| `GET /conversations` | `InboxUseCase`: yours as a teacher and/or school team member, newest first, with unread counts |
| `GET /conversations/unread-count` | Total unread (for the header) |
| `POST /applications/:applicationId/conversation` | `OpenConversationUseCase`: open or create |
| `GET /conversations/:id` | `GetConversationUseCase`: latest 200 messages; marks read; says `mySide`, `canSend`, `masksContacts` |
| `GET /conversations/:id/messages?after=` | `PollMessagesUseCase`: newer messages (the web polls every 5s); marks read |
| `POST /conversations/:id/messages` | `SendMessageUseCase`: masks contacts before interview; 409 if the application ended |

Outsiders get 404 for everything (we don't reveal a conversation exists).

## Events
- **Publishes:** `messaging.unread_reminder`

## Owned tables (`prisma/schema/messaging.prisma`)
Conversation, Message

## Depends on
`applications` (`ApplicationsFacade.parties`: who's involved and the current status), `schools` (roles, names), `teachers` (names, photos), `jobs` (titles).

## Later
A live connection (WebSockets) without changing the screens, attachments, and "invite to apply" outreach.
