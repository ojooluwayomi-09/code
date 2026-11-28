# moderation

**Purpose:** reports and the review team's decisions. Anyone with a confirmed email and verified phone can report a teacher profile, a job, or a message sent to them. Reviewers (admins) see the reports grouped by what was reported, and decide.

## Public API (`index.ts`)
- `ModerationModule` only. Nothing else calls into it.

## HTTP routes (`packages/contracts/src/moderation`)
| Route | Who | Use case |
|---|---|---|
| `POST /reports` `{ targetType, target, reason, details? }` | Signed in, **verified** | `CreateReportUseCase`. `target` is the profile or job link name (slug), or the message ID |
| `GET /admin/reports` | ADMIN | `ReportQueueUseCase`: open reports grouped per thing, urgent first, then oldest |
| `GET /admin/reports/:targetType/:targetId` | ADMIN | `GetReportCaseUseCase`: what was reported, every report, history, current state and allowed decisions |
| `POST /admin/reports/:targetType/:targetId/decision` `{ action, note }` | ADMIN | `DecideReportCaseUseCase` |

## Rules
**Reporting:**
- **One report per person per thing.** A second report gets 409.
- **Limit:** at most 10 reports per person in 24 hours (429).
- **Not yourself:** you can't report your own profile, your school's jobs, or messages from yourself or your own school team (422).
- **Messages:** can only be reported by someone in that conversation. To anyone else the message is "not found", so message IDs can't be probed.
- **Something else:** the "Something else" reason needs at least 10 characters of details.
- **A copy is kept:** each report stores what it was about (name, job title, message text) at that moment, so reviewers see it even if it's later edited.

**Queue order** (`packages/domain/moderation`):
- **Urgent** (`HIGH`): scam or harassment reports, or 3+ separate reporters.
- **Within each priority:** oldest first.

**Auto-hide:** once **3 separate people** have open reports about the same thing, it's hidden automatically until a reviewer decides. Reporters must have a verified phone (one account per number), so this can't be triggered with throwaway accounts.

## Decisions
Each decision needs a note, which is kept in the case history and never shown to the person reported or to the reporters.

| Action | Effect |
|---|---|
| `DISMISS` | Nothing wrong. Closes the open reports. If the thing was only hidden **automatically**, it's shown again |
| `HIDE` | Hides the profile (public page and matching), job (board, page and matching; no new applications) or message (both sides see "removed"). Reports closed as acted on |
| `SUSPEND` | Hides it, and suspends the account(s) behind it: the teacher, the message's sender, or **the owners of the job's school**, in which case **all of that school's jobs are hidden**. Suspended people are signed out at once and can't sign in |
| `RESTORE` | Shows it again, and dismisses any open reports |
| `REINSTATE` | Lifts the suspensions this case made. For a school, its jobs hidden by the suspension come back. Jobs hidden for other reasons stay hidden |

The case response lists `allowedActions` for its current state. The API refuses anything else with 409.

Reviewers can't decide on reports about themselves or a school they belong to (403).

## Who does what
This module never touches other modules' tables. Effects go through facades:
- **Hiding:** `TeachersFacade.setHiddenByModeration`, `JobsFacade.setHiddenByModeration` / `hideAllForSchool` / `unhideForSchool`, `MessagingFacade.setRemoved`.
- **Suspending:** `IdentityFacade.suspend` / `reinstate`. Identity revokes sessions and keeps an in-memory list of suspended IDs, so access tokens are refused straight away (reloaded every minute).
- **Looking up:** `SchoolsFacade.ownerIds` / `roleOf`, `MessagingFacade.messageForReport`.

## Owned tables (`prisma/schema/moderation.prisma`)
- **Report:** one per person per thing.
- **ModerationAction:** a permanent decision log, including auto-hides and the accounts each suspension affected.

## Not yet
- **Screens:** the report button, the `/admin/reports` page and an admin home page are coming in the next step.
- **Alerts:** "We reviewed your report" to reporters, and "Your job was hidden" to the owner.
- **Appeals:** there's no appeal form; people contact support.
