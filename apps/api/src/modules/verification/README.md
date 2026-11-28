# verification

**Purpose:** the Verified badge. Teachers upload a government ID, a degree/NCE and a TRCN certificate. The review team approves or rejects each one, and reviews schools' CAC requests. Manual review at MVP ([ADR 0006](../../../../../docs/adr/0006-manual-id-review-at-mvp.md)).

## Public API (`index.ts`)
- `VerificationModule` only. Others learn about decisions from **events**.

## HTTP routes (`packages/contracts/src/verification`)
| Route | Who | Use case |
|---|---|---|
| `GET /verification/me` | TEACHER | `MyVerificationUseCase`: each check's status, rejection reason and current badge |
| `POST /verification/me/checks` `{ type, assetId, documentNumber? }` | TEACHER | `SubmitCheckUseCase`: needs a profile. TRCN needs its number. A rejected or in-review document can be replaced (the old file is deleted); a verified one can't |
| `GET /admin/verification/queue` | ADMIN | `ReviewQueueUseCase`: teacher documents and schools waiting, oldest first |
| `GET /admin/verification/checks/:id` | ADMIN | `GetCheckForReviewUseCase`: the document (10-minute link) plus the teacher's other checks. **Every opening is logged** in `VerificationDocumentView` |
| `POST /admin/verification/checks/:id/decision` | ADMIN | `DecideCheckUseCase`: approve, or reject with a reason; only while IN_REVIEW |
| `GET /admin/verification/schools/:id` · `POST …/decision` | ADMIN | `SchoolReviewUseCases`: via `SchoolsFacade` (the schools module owns the School row) |

**Rules:**
- Reviewers can't review their own documents, or approve a school they're a member of.
- Rejections always carry a reason, which the teacher or school sees.

## Becoming a reviewer
Create an account, then run `pnpm --filter @r2t/api admin:grant <email or verified phone>` (production: `node dist/cli/grant-admin.js <email>`). There's deliberately no HTTP route for this. Access starts within 15 minutes, or straight away after signing in again.

## Badge
After each decision, the module publishes `verification.teacher_checks_changed`, which lists every verified type. The teachers module listens, recomputes `badgeTier` with `computeBadgeTier` (Verified = ID + degree + TRCN) and the profile-strength verification points. It doesn't call this module.

## Events
- **Publishes:** `verification.teacher_checks_changed`
- **Via schools:** `schools.verification_decided`

## Owned tables (`prisma/schema/verification.prisma`)
VerificationCheck (one per teacher per type), VerificationDocumentView (access log)

## Privacy (NDPA)
- Documents are `VERIFICATION_DOCUMENT` uploads in the **private** bucket, served only by 10-minute links.
- Schools only see the badge.
- `evidenceDeleteAt` is set to 90 days after each decision. **To do (worker, with notifications):** a scheduled job that deletes the files past that date.

## Not yet
References (Phase 3 later), automatic NIN check behind flag `verification.autoIdCheck` (ADR 0006 triggers), the evidence-deletion job.
