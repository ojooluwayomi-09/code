# applications

**Purpose:** the hiring pipeline. Teachers apply to jobs and track progress; schools review candidates, move them through the stages, and keep private notes.

## Public API (`index.ts`)
- `ApplicationsModule` only. Other modules learn about applications from its **events**, not by calling it.

## HTTP routes (`packages/contracts/src/applications/routes.ts`)
| Route | Who | Use case |
|---|---|---|
| `POST /applications` `{ jobSlug, coverNote? }` | TEACHER | `ApplyUseCase`: job must be accepting; profile needs ≥1 subject and an LGA (`domain/application-pipeline/readiness`); one application per job |
| `GET /applications/mine` | TEACHER | `ListMyApplicationsUseCase`: the tracker, with timeline and allowed moves |
| `GET /jobs/:jobId/applications` | school member | `ListCandidatesUseCase`: light cards, nothing private |
| `GET /schools/:schoolId/application-counts` | school member | `CountApplicationsUseCase`: total and unseen per job |
| `GET /applications/:applicationId` | school member | `GetCandidateUseCase`: full view; **opening a new application marks it VIEWED** |
| `POST /applications/:applicationId/notes` | school member | `AddNoteUseCase`: private team notes |
| `POST /applications/:applicationId/transition` `{ to }` | teacher or school | `TransitionApplicationUseCase`: the caller is TEACHER if it's their application, otherwise SCHOOL; legality from `domain/application-pipeline` |

"School member" means OWNER, ADMIN or RECRUITER of the job's school (`applications.config.ts`). Others get 404.

## What schools see, and when
- **Candidate list:** name, headline, photo, badge, profile strength, years of experience, LGA. No pay, no files.
- **Candidate page:** the teacher's full profile, including pay, commute, availability and portfolio (10-minute links), even if their public page is hidden. Teachers agree to this by applying.
- **Phone number:** only from **INTERVIEW** onward (`canSeeContact`).

## Events
- **Publishes:** `applications.submitted`, `applications.status_changed` (actorUserId is null for automatic moves)
- **Listens:** `jobs.status_changed`. When a job is CLOSED or FILLED, every open application is moved to REJECTED by SYSTEM, with reason `JOB_CLOSED`/`JOB_FILLED`. Hired and withdrawn applications are left alone. The listener is idempotent.

All writes and their events go through `UnitOfWork.run`, so they commit together ([ADR 0009](../../../../../docs/adr/0009-transactional-outbox.md)). `move()` only succeeds from the status it read, so two people acting at once can't both win.

## Owned tables (`prisma/schema/applications.prisma`)
Application (with `schoolId` copied from the job), ApplicationEvent (audit trail), ApplicationNote

## Depends on
`jobs` (`JobsFacade`), `schools` (`SchoolsFacade`: roles, names), `teachers` (`TeachersFacade`: readiness, candidate cards, profile for application), `identity` (`IdentityFacade`: phone from interview).

## Not yet
Notifications to teachers and schools on each change (Phase 3, they'll listen to these events), team member names on notes (with team invites), matching scores on candidates (matching slice).
