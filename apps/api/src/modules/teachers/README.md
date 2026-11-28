# teachers

**Purpose:** the teacher's storefront profile, including subjects, curricula, experience, area, salary range, commute, weekly availability, profile photo, video intro (uploaded file or YouTube/Vimeo link), portfolio files, the profile-strength score and the public page.

## Public API (`index.ts`)
- `TeachersModule`
- `TeachersFacade.getSummary(userId)` → `{ userId, slug, fullName, badgeTier, strengthPercent } | null`
- **Moderation** (called by `moderation`): `setHiddenByModeration` / `isHiddenByModeration`. A hidden profile (`hiddenByModerationAt`) is off its public page and matching; schools it applied to still see it.

## HTTP routes (`packages/contracts/src/teachers/routes.ts`)
| Route | Who | Use case |
|---|---|---|
| `GET /teachers/me` | TEACHER | `GetMyProfileUseCase`, returns `{ profile }` (null before first save) |
| `PUT /teachers/me` | TEACHER | `SaveMyProfileUseCase`: whole-profile save, strength recomputed, slug fixed at creation |
| `PUT /teachers/me/photo` `{ assetId \| null }` | TEACHER | `SetProfileMediaUseCase`: attach/remove photo; the old file is deleted |
| `PUT /teachers/me/video` `{ assetId \| null }` | TEACHER | `SetProfileMediaUseCase`: same for the intro video (shown instead of the link) |
| `POST /teachers/me/portfolio` | TEACHER | `AddPortfolioItemUseCase`: max 10 (`PORTFOLIO_FULL`) |
| `DELETE /teachers/me/portfolio/:itemId` | TEACHER | `RemovePortfolioItemUseCase`: deletes the file too |
| `GET /teachers/public/:slug` | anyone | `GetPublicProfileUseCase`: hidden profiles return 404 |

File routes need a saved profile (`PROFILE_NOT_FOUND` otherwise) and a completed upload owned by the teacher (checked via `MediaFacade.requireUsable`).

## Privacy (decision 7)
The public view (`toPublicView` in `teachers.mapper.ts`) never includes salary, commute distance, availability, exact location or portfolio files (those are private links). Area is LGA + state only. Change that function to change what the public sees.

## Events
- Publishes: `teachers.profile_saved`

## Owned tables (`prisma/schema/teachers.prisma`)
TeacherProfile, TeacherSubject, AvailabilitySlot, PortfolioItem

## Depends on
`media` (via `MediaFacade`): file ownership checks, URLs, deleting replaced files.

## Rules used (`packages/domain`)
`computeProfileStrength` (weights in `profile-strength/strength.ts`), `strengthInputFromProfile`, `slugify`. `strengthOf` in `teachers.mapper.ts` adds the photo, video file and portfolio count. Verification items count as "not done" until the verification module (Phase 3).
