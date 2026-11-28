# analytics

**Purpose:** view counters. Teachers see "your profile was viewed N times, by M schools". Schools see views per job.

## Public API (`index.ts`)
- `AnalyticsModule` only.

## HTTP routes (`packages/contracts/src/analytics`)
| Route | Who | Use case |
|---|---|---|
| `POST /analytics/views` `{ target, slug, visitorKey }` | anyone (called by the web server) | `RecordViewUseCase` |
| `GET /analytics/teachers/me` | TEACHER | `MyProfileViewsUseCase`: last 7 days, last 30 days, distinct schools in 30 days |
| `GET /schools/:schoolId/job-views` | the school's team | `SchoolJobViewsUseCase`: per job, last 7 days and all time |

## Counting rules
- **One count per viewer per day:** unique on target, viewer and day. A signed-in viewer is `u:<userId>`; a signed-out visitor is `a:<hash>`.
- **Not counted:**
  - crawlers and link previews (`isBot` in `packages/domain/analytics`, checked by the web server)
  - a teacher viewing their own profile
  - a school viewing its own job
  - unknown links
- **School views:** when the viewer belongs to a school, `viewerSchoolId` is stored. That's what gives "M schools viewed you".
- **What counts as a profile view:** the public profile page (`/t/[slug]`) and the school's candidate page. The candidate page counts even if the profile is hidden, because the school is still looking.

## Privacy
- No IP addresses are stored.
- The web server hashes address + browser with a random value that lives only in its memory (`shared/analytics/record-view.ts`), so the stored key can't be traced back. That also means a server restart can count the same visitor twice that day, which is acceptable for a counter.

## Owned tables (`prisma/schema/analytics.prisma`)
PageView

## Depends on
`teachers` (`idBySlug`), `jobs` (`summaryBySlug`, `idsForSchool`), `schools` (`schoolIdsOf`, `roleOf`).

## Later
Roll old rows up into daily totals (the `DailyStat` idea in ARCHITECTURE §5) once the table grows. Phase 6 adds funnel analytics.
