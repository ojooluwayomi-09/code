# schools

**Purpose:** school accounts (standalone from SchoolsCompass for now), the school's team members and roles, and verification requests (CAC number → ops review).

## Public API (`index.ts`)
- `SchoolsModule`
- `SchoolsFacade.roleOf(userId, schoolId)` → `'OWNER' | 'ADMIN' | 'RECRUITER' | null`
- `SchoolsFacade.summaryFor(userId, schoolId)` → `{ id, name, verificationStatus } | null`
- `SchoolsFacade.ownerIds`: used by `moderation` when a school is suspended.

## HTTP routes (`packages/contracts/src/schools/routes.ts`), all require the SCHOOL_MEMBER role
| Route | Use case |
|---|---|
| `GET /schools/mine` | `ListMySchoolsUseCase` |
| `POST /schools` | `CreateSchoolUseCase`: creator becomes OWNER |
| `PUT /schools/:schoolId` | `UpdateSchoolUseCase`: OWNER/ADMIN; renaming a VERIFIED school sends it back to PENDING |
| `POST /schools/:schoolId/verification` | `RequestSchoolVerificationUseCase`: OWNER/ADMIN; UNVERIFIED/REJECTED → PENDING. Optional `cacDocumentAssetId` (a completed SCHOOL_DOCUMENT upload by the same user) |

Non-members get 404 (we don't reveal a school exists). Members without permission get 403.

## Events
- Publishes: `schools.school_created`, `schools.verification_requested` (the ops review queue listens to this in Phase 3)

## Owned tables (`prisma/schema/schools.prisma`)
School, SchoolMember

## Depends on
`media` (via `MediaFacade`): checks the uploaded CAC certificate, deletes a replaced one.

## Config
`schools.config.ts`: which member roles may edit or request verification.

## Not yet
The ops review screen (Phase 3), inviting team members.
