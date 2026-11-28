# jobs (web feature)

**Purpose:** the school's job posting wizard (with live "typical pay" guidance), job status actions, the school's jobs list, the public jobs board (`/jobs`) and public job pages (`/jobs/[slug]`, with Google for Jobs structured data).
**Talks to:** API `jobs` module via `jobRoutes`. The pay-fit hint uses `payFit` from `@r2t/domain`, and the allowed status buttons use `nextJobStatuses`, the same rules the API enforces.

- `index.ts` → `JobWizard` (client), `JobStatusActions` (client), `SchoolJobList`, `PublicJobView`, `JobCard`, `JOB_STATUS`
- `server/index.ts` → `getSchoolJobs`, `getJob`, `getPublicJob`, `getPublicJobs`
- `labels.ts` → status badges and action wording

The board's filters are a plain GET form, so they work without JavaScript and every result page has its own URL.
