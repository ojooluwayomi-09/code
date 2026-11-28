# school-account (web feature)

**Purpose:** create and edit a school, show its overview, and request verification with a CAC number and optional certificate upload (`shared/upload`).
**Talks to:** API `schools` module via `schoolRoutes`.

- `index.ts` → `SchoolForm` (create/edit), `VerificationCard`, `SchoolOverview`
- `server/index.ts` → `getMySchools()`, `getMyPrimarySchool()` (MVP: one school per account)
