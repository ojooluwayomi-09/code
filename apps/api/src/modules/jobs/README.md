# jobs

**Purpose:** teaching vacancies. Covers the school's posting wizard, the job lifecycle (draft → open ⇄ paused → closed / filled), the public jobs board and job pages, and salary guidance.

## Public API (`index.ts`)
- `JobsModule`
- `JobsFacade.summary(jobId)` → `{ id, schoolId, slug, title, subjectCode, levels, status, acceptingApplications } | null`. Used by applications and matching.
- **Moderation** (called by `moderation`): `setHiddenByModeration`, `hideAllForSchool`, `unhideForSchool`. A hidden job (`hiddenByModerationAt`) is off the board, its page and matching, and `acceptingApplications` is false.

## HTTP routes (`packages/contracts/src/jobs/routes.ts`)
| Route | Who | Use case |
|---|---|---|
| `GET /schools/:schoolId/jobs` | school member (OWNER/ADMIN/RECRUITER) | `ListSchoolJobsUseCase` |
| `POST /schools/:schoolId/jobs` | same | `CreateJobUseCase`: always a DRAFT; slug fixed now |
| `GET /jobs/:jobId` | same | `GetJobUseCase` |
| `PUT /jobs/:jobId` | same | `UpdateJobUseCase`: not once FILLED; an open job can't get a past closing date |
| `POST /jobs/:jobId/status` | same | `ChangeJobStatusUseCase`: moves checked by `packages/domain/job-lifecycle`; sets `postedAt` on first publish; publishes `jobs.status_changed` |
| `GET /jobs/public?subjectCode&level&lga&cursor&limit` | anyone | `ListPublicJobsUseCase`: OPEN and before the closing date, newest first |
| `GET /jobs/public/:slug` | anyone | `GetPublicJobUseCase`: drafts 404; closed/filled still resolve with `acceptingApplications: false` |
| `GET /salary-benchmarks?subjectCode&level&stateCode` | anyone | `GetSalaryBenchmarkUseCase` |

Outsiders get 404 for a school's jobs (we don't reveal they exist). Members without a job-managing role get 403.
**Route order:** in `jobs.controller.ts` the `/jobs/public…` routes must stay above `/jobs/:jobId`.

## Salary guidance
`salaryBenchmark()` in `packages/domain/salary-benchmarks`:
- **Until a subject + level + state has 5 or more jobs from the last 12 months:** shows our starting estimate from `salary-estimates.config.ts`.
- **After that:** shows quartiles of real jobs' salary midpoints, rounded to ₦5,000.

⚠ **The starting estimates are drafts.** Review them in `salary-estimates.config.ts`.

## Privacy
Public views (`toPublicJobView`) show the LGA only: never the school's street address, phone, CAC number, or who posted the job.

## Events
- Publishes: `jobs.status_changed` (applications will listen to auto-reject open applications when a job closes or fills)

## Owned tables (`prisma/schema/jobs.prisma`)
Job

## Depends on
`schools` via `SchoolsFacade` (`roleOf` for permissions, `publicSummaries` for the hiring school's name and badge).

## Config
`jobs.config.ts`: who may manage jobs and the salary lookback window. `salary-estimates.config.ts`: starting pay estimates.
