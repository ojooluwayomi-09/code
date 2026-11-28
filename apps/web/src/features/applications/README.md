# applications (web feature)

**Purpose:** applying for jobs, the teacher's tracker, and the school's candidate pipeline (list, full candidate view, status actions, private team notes).
**Talks to:** API `applications` module via `applicationRoutes`. Status wording lives in `labels.ts`; which moves are allowed always comes from the API (`nextActions`), which uses `packages/domain/application-pipeline`.

- `index.ts` → `ApplicationTracker`, `CandidateList`, `CandidateDetailView`, `STATUS_TONE`, `statusLabel`
- `server/index.ts` → `getMyApplications`, `getCandidates`, `getCandidate` (opening marks it Viewed), `getApplicationCounts`, `JobApplyBox` (the apply area on public job pages)

The public job page (`app/jobs/[slug]`) passes `JobApplyBox` into the jobs feature's `PublicJobView` through its `action` slot, so the two features don't import each other's internals.
