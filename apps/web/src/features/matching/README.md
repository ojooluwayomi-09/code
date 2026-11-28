# matching (web feature)

**Purpose:** "Jobs for you" for teachers (dashboard preview plus `/teacher/jobs`) and "Suggested teachers" on a school's job page, each with reason chips such as "Teaches Mathematics • 6 yrs • About 4 km away • Fits budget".
**Talks to:** API `matching` module via `matchingRoutes`. All scoring happens in the API (`packages/domain/matching`); this feature only displays results.

- `index.ts` → `JobsForYou`, `SuggestedTeachers`, `MatchReasons`
- `server/index.ts` → `getJobsForMe()`, `getSuggestedTeachers(jobId)`
