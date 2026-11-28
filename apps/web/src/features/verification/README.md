# verification (web feature)

**Purpose:** a teacher's **Get verified** page (ID, degree and TRCN uploads with status), and the review team's screens under `/admin/verification`.
**Talks to:** API `verification` module via `verificationRoutes`.

- `index.ts` → `VerificationChecklist` (client), `DecisionForm` (client), `DocumentViewer`
- `server/index.ts` → `getMyVerification`, `getReviewQueue`, `getCheckForReview` (logged by the API), `getSchoolForReview`
