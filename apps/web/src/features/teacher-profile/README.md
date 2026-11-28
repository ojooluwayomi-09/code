# teacher-profile (web feature)

**Purpose:** the teacher's profile editor (with the live strength meter), photo/video/portfolio uploads, the dashboard strength card, and the public storefront page.
**Talks to:** API `teachers` module via `teacherRoutes`. The strength score uses `@r2t/domain`, the same code the API uses.

- `index.ts` → `ProfileEditor` (client), `ProfileFiles` (client: photo, video, portfolio; uses `shared/upload`), `StrengthMeter`, `PublicProfileView`
- `server/index.ts` → `getMyTeacherProfile()`, `getPublicTeacherProfile(slug)`
- `availability.ts` → maps the Mon–Sat × morning/afternoon/evening grid to stored time windows
- `video.ts` → YouTube/Vimeo link → embeddable player URL
