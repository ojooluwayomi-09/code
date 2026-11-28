# analytics (web feature)

**Purpose:** view counters. Teachers see a profile-views card; schools see views per job on their jobs list.
**Talks to:** API `analytics` module via `analyticsRoutes`.

- `index.ts` → `ProfileViewsCard`
- `server/index.ts` → `getMyProfileViews()`, `getSchoolJobViews(schoolId)`
- Recording a view lives in `shared/analytics/record-view.ts` (`recordView(target, slug)`), so any page can count itself. It runs after the response is sent and skips crawlers.
