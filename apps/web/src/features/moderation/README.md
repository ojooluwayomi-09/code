# moderation (web feature)

**Purpose:** the **Report** link on teacher profiles, job pages and messages, and the review team's screens under `/admin/reports`.
**Talks to:** API `moderation` module via `moderationRoutes`.

- `index.ts` → `ReportButton` (client), `CaseDecisionForm` (client), `TARGET_LABEL`
- `server/index.ts` → `getReportQueue`, `getReportCase`

**Report button** (`<ReportButton targetType target />`):
- A quiet "Report" link that opens a short form: a reason, plus optional details (required for "Something else").
- Signed-out visitors are asked to sign in. Unverified accounts are sent to `/account/verify`.
- Already reported shows a friendly note instead of an error.
- In chats, it only appears on messages from the other side.

**Admin screens:**
- `/admin`: home page with counts for reports (and how many are urgent), teacher documents and schools.
- `/admin/reports`: the queue, urgent first.
- `/admin/reports/<teacher|job|message>/<id>`: the case page, showing:
  - what was reported, every report and the history
  - buttons only for the decisions that apply right now (`allowedActions`)
  - a confirmation step before suspending or reinstating

**Owners see a notice:** a hidden teacher profile (`/teacher/profile`) and a hidden job (`/school/jobs/<id>`) each show a red notice. Hidden messages show as "removed" in the chat.
