# matching

**Purpose:** "Jobs for you" for teachers and "Suggested teachers" for a school's job, ranked with reasons. Reasons look like `SUBJECT`, `EXPERIENCE`, `DISTANCE`, `BUDGET_FIT`, `CURRICULUM` and `VERIFIED`.

## Public API (`index.ts`)
- `MatchingModule` only.

## HTTP routes (`packages/contracts/src/matching/routes.ts`)
| Route | Who | Use case |
|---|---|---|
| `GET /matching/jobs-for-me` | TEACHER | `JobsForTeacherUseCase`: open jobs they fit and haven't applied to. If the profile lacks subjects or an LGA, returns `missing` instead |
| `GET /matching/jobs/:jobId/teachers` | the job's school team | `SuggestTeachersUseCase`: **public** profiles that fit, excluding people who already applied. Empty once the job is closed or filled |

## How matching works (`packages/domain/matching`)
1. **Hard filters:**
   - the teacher teaches the subject at one of the job's levels
   - the distance from LGA centre to LGA centre is within the teacher's travel limit (15 km if they didn't set one)
   - the teacher's minimum pay is not above the job's maximum
2. **Score (0–100):** `MATCH_WEIGHTS_V1`, which weighs subject experience, curriculum overlap, closeness, pay fit, badge, profile strength, and meeting the job's minimum experience.
3. **Ordering:** best score first; ties go to whoever is closer.

**Distance:** measured between approximate LGA centres (`LGA_CENTRES` in contracts; decision 11). No home addresses are stored or shown, and schools see only "same LGA" or "about N km". This replaces the PostGIS plan for now. PostGIS becomes worthwhile if teachers can drop a precise pin later.

## Privacy
- Hidden profiles (`isPublic: false`) are never suggested to schools. Those teachers can still see "Jobs for you" and apply.
- Suggestions show the same light card as the candidate list: no pay, files or contact details.

## Owned tables
None. It reads through `JobsFacade.openForMatching/matchInputs`, `TeachersFacade.matchInputs/discoverable`, `ApplicationsFacade.appliedJobIds/applicantIds` and `SchoolsFacade.roleOf`.

## Scale
All candidates for one subject are scored in memory, which is fine for the Lagos pilot (thousands of profiles). Move to SQL pre-filtering or a search engine (ARCHITECTURE §6 "Later") when a single subject has tens of thousands of profiles.

## Not yet
- An "Invite to apply" button. It needs notifications (Phase 3).
- Ratings and recent activity in the score (Phase 4).
- Match scores on the candidate list.
