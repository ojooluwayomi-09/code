# scheduling (web feature)

**Purpose:** interview booking.
- **`InterviewCard`** appears on the school's candidate page and the teacher's tracker. Schools use it to offer up to 5 times, and teachers to pick one, add it to their calendar, or cancel.
- **`UpcomingInterviews`** is a card for the dashboards.

All times are shown and entered in Lagos time.

**Talks to:** API `scheduling` module via `interviewRoutes`. The calendar file is a plain link (`interviewCalendarPath`).

- `index.ts` → `InterviewCard` (client), `UpcomingInterviews`
- `server/index.ts` → `getUpcomingInterviews()`
