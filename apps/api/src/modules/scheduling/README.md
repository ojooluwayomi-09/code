# scheduling

**Purpose:** interview booking. The school offers times, the teacher picks one, and both get reminders.

## Rules
- **When:** times can be offered once the application is at **INTERVIEW** (or OFFER, if it moved on before booking). Only the school team (OWNER/ADMIN/RECRUITER) offers them, and only the teacher picks one.
- **Valid times** (`checkSlots` in `packages/domain/scheduling`):
  - 1–5 slots
  - at least 1 hour ahead and at most 60 days ahead
  - no duplicates, and no two slots closer together than the interview length
- **Mode:** in person (needs an address), video (needs a link) or phone. Length 15–240 minutes.
- **Changing times:** new times replace unbooked ones (same interview). Once booked, it must be cancelled before offering new times; that creates a new interview, and the cancelled one is kept as history.
- **Booking is atomic:** two clicks can't double-book.
- **Cancelling:** either side can cancel, with an optional reason.
- **Reminders:** `InterviewReminderJob` runs every minute (`dueReminder`). Each booked interview gets a 24-hour and a 1-hour reminder, each once. If it's booked at short notice, only the 1-hour one is sent.
- **Calendar:** a booked interview has an `.ics` "Add to calendar" file (Google, Apple, Outlook), with an alarm 1 hour before.

## HTTP routes (`packages/contracts/src/scheduling`)
| Route | Use case |
|---|---|
| `GET /applications/:applicationId/interview` | `GetInterviewUseCase`: current interview (or null), plus what the viewer may do |
| `POST /applications/:applicationId/interview` | `ProposeInterviewUseCase` (school) |
| `POST /interviews/:id/book` `{ slotId }` | `BookInterviewUseCase` (teacher) |
| `POST /interviews/:id/cancel` `{ reason? }` | `CancelInterviewUseCase` (either side) |
| `GET /interviews/upcoming` | `UpcomingInterviewsUseCase`: booked and still to come, for dashboards |
| `GET /interviews/:id/calendar.ics` | `InterviewCalendarUseCase` |

Outsiders get 404.

## Events
- **Publishes:** `scheduling.interview_proposed`, `interview_booked`, `interview_cancelled`, `interview_reminder` (`kind: 24H | 1H`)
- **Notifications:** turns these into alerts (bell + email):
  - times offered → the teacher
  - booked → the school team
  - cancelled → the other side
  - reminders → both sides

## Owned tables (`prisma/schema/scheduling.prisma`)
Interview, InterviewSlot

## Depends on
`applications` (parties and status), `schools` (roles, names), `teachers` (names), `jobs` (titles).

## Later
Job-wide slot pools (one set of times for many candidates), SMS reminders, video-call links generated automatically.
