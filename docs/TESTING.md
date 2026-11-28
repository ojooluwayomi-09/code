# Testing Ready 2 Teach

There are three ways to test, from quickest to most thorough:

1. **`pnpm check`** (about 10 minutes): types, boundary rules, data ownership and all unit tests. Run it before every push. It's the same as CI.
2. **Smoke tests** (2–5 minutes each): scripts that drive the real running app through complete journeys and print ✓/✗ for each check.
3. **By hand in the browser**: the walkthroughs below. Use them to see the product the way teachers and schools will.

> **Run one at a time.** Two `pnpm check` / `pnpm test` runs at once (e.g. one in your terminal and one started by Claude) write to the same folders and produce false failures. See [Troubleshooting](#troubleshooting).

## Start the app

First time on this computer? Follow [SETUP-GUIDE.md](SETUP-GUIDE.md), which covers installing the tools and running `pnpm bootstrap` once.

After that, each time:

```bash
pnpm infra:up                                   # Docker Desktop must be running (Postgres, Redis, Mailpit)
pnpm --filter @r2t/api db:deploy                # after pulling new code (creates new tables)
pnpm dev
```

Then open http://localhost:3000. The first start on Windows/WSL takes a few minutes. Wait until the terminal shows both `Ready 2 Teach API listening on :4000` and `Ready in …`. Until then, sign-in shows "Network error".

`pnpm dev` builds the shared packages once, then runs the API and the website. If you edit anything in `packages/*`, restart it (or use `pnpm dev:all`, which is heavier).

Nothing real is sent in development:

| What | Where to find it |
|---|---|
| Emails (confirm your email, reset password, alerts) | **Mailpit: http://localhost:8035** |
| Phone verification codes | **Shown on the page** (Account → Verify), with a **Use this code** button |
| SMS alerts (interview invites, offers, hires) | The `pnpm dev` terminal, in a box starting `SMS to +234…` |

### Create an account and sign in

Sign-in uses **email + password** or **Google** ([ADR 0012](adr/0012-email-google-sign-in-phone-verification.md)).

1. **Create an account:** go to http://localhost:3000/sign-in, choose **Create an account**, and enter any email (e.g. `teacher1@test.com`), a password of 8+ characters, and tick the terms.
   - **Continue with Google** only appears once Google is set up ([playbooks/google-sign-in.md](playbooks/google-sign-in.md)).
2. **Choose a role:** Teacher or School (or both).
3. **Confirm the email:** open **Mailpit** (http://localhost:8035), open "Confirm your email address" and click **Confirm email**.
4. **Verify the phone:**
   - Go to **Account → Verify**, or click **Verify now** on the yellow banner.
   - Enter any Nigerian number, e.g. `0803 123 4567`, and press **Send code**.
   - Press **Use this code**, then **Verify**.

You need **both** (confirmed email and verified phone) before you can **apply for a job** or **publish a job**. Browsing, building a profile and saving job drafts work without them.

- **Forgot your password?** Use **Forgot password?** on the sign-in page. The reset link arrives in Mailpit.
- **A teacher and a school at once:** use two browser windows, one normal and one **private/incognito**, so each has its own sign-in. Use a **different email and phone number** for each: a number can only be verified on one account.

## Walkthroughs

### 1. Teacher profile (Phase 1)
1. Create a teacher account (above).
2. **Create your profile:**
   - Fill in your name, subjects, LGA, salary and availability.
   - Watch the strength meter on the right rise as you add things.
   - Click **Create my profile**.
3. **Add files:**
   - **Photo:** add one. Any JPG or PNG works.
   - **Video:** upload a short video (60 seconds or less), or paste a YouTube link.
   - **Portfolio:** add a PDF.
4. **Check your public page:** on the dashboard, click **View public page** (`/t/<your-name>`).
   - You should see your photo, video, subjects and LGA.
   - You should **not** see salary, availability or portfolio files.
5. **Hide your profile:** untick **Show my profile publicly** and save. The public page should now say "not found". Tick it again afterwards.

### 2. School and verification request (Phase 1)
1. In the private window, create a school account.
2. Create the school.
3. Under **Verification**, enter a CAC number like `RC123456`, optionally attach a PDF, and send. The status changes to "Verification in review".

### 3. Post a job (Phase 2)
Before step 4, the school account needs a **confirmed email and verified phone**.
1. **Start a job:** on the school dashboard, click **Post a job**.
2. **Watch the pay guide:** pick a subject and level. **Typical monthly pay** appears on the right.
3. **Check the pay hint:** type a salary below it. You should see "Below typical pay".
4. **Publish:** click **Publish job**. If the account isn't verified yet, you're taken to **Account → Verify** and the job is kept as a draft. Otherwise, on the job's page, check:
   - the status is **Open**
   - **View public page** opens `/jobs/<slug>`, which shows the salary and LGA but not your street address
5. **Find it on the board:** open http://localhost:3000/jobs, which anyone can see. Filter by subject or LGA.
6. **Try the status buttons:**
   - **Pause** takes the job off the board.
   - **Reopen** puts it back.
   - Don't mark it filled yet.

### 4. Apply and hire (Phase 2)
The teacher account needs a **confirmed email and verified phone** to apply.
1. **Apply as the teacher:** in the teacher window, open the job from `/jobs` and click **Apply now**, optionally with a note.
   - Not verified yet? It says so, with a **Verify now** link.
   - If your profile has no subject or LGA, it tells you what to add first.
2. **Check the tracker:** go to **Dashboard → My applications**. You should see the job at **Applied**.
3. **Open the candidate as the school:** go to **Manage jobs**. The job shows "1 applicant" and "1 new". Open the job, then click the teacher's name.
   - You see their full profile, including expected pay and portfolio.
   - There's **no phone number** yet.
4. **Teacher sees "Viewed":** refresh **My applications** in the teacher window. The stage is now **Viewed**.
5. **Move the candidate forward as the school:**
   - Click **Shortlist**.
   - Click **Invite to interview**. The teacher's **verified phone number** now appears.
   - Add a team note. The teacher can never see it.
   - Click **Make an offer**.
6. **Accept as the teacher:** **My applications** shows **Accept offer** and **Withdraw**. Accept it. The status becomes **Hired**.
7. **Test the automatic decline:**
   - Create a third account (new email + phone), verify it and apply as another teacher.
   - As the school, mark the job **filled**.
   - Within a couple of seconds, that teacher's tracker shows **Not selected** and "The school filled this position".
   - The hired teacher stays **Hired**.

### 5. Matching (Phase 2)
1. **Set up the teacher:** their profile needs a subject at the job's level (e.g. Mathematics, SSS) and an LGA near the job, e.g. Surulere or Mushin for a Surulere job. Set **Max commute** to about 10 km.
2. **Check "Jobs for you":** the teacher dashboard shows the job, with chips like "Teaches Mathematics • 5 yrs • About 4 km away".
3. **Check "Suggested teachers":** on the school's job page, the teacher appears, as long as their profile is public and they haven't applied.
4. **Try the rules:**
   - Change the teacher's LGA to Epe and save. The job disappears from their list: too far.
   - Untick **Show my profile publicly**. They disappear from the school's suggestions, but can still see and apply for jobs.
   - Apply. They move from "Suggested teachers" to the candidate list.

### 6. View counters (Phase 2)
1. **Teacher profile views:** in the school window, open the teacher's public profile (`/t/<name>`). Also open their application, if they applied.
2. **Check the teacher's count:** in the teacher window, refresh the dashboard. **Profile views** shows 1 in the last 7 days and 1 school. Opening it again the same day doesn't add more, and the teacher's own visits don't count.
3. **Job views:** open a job's public page signed out (e.g. in another browser). The school's **Manage jobs** list shows "1 view" for that job.

### 7. Verification and badges (Phase 3)
1. **Make yourself a reviewer:**
   - Create an account you'll use as the reviewer. Any role is fine.
   - In a terminal, run `pnpm --filter @r2t/api admin:grant reviewer@test.com`. Use that account's email, or its verified phone.
   - Sign out and in again. **Account → Admin: review queue** appears.
2. **Submit documents as the teacher:** go to **Dashboard → Get verified** and upload any PDF or photo for Government ID, Degree and TRCN. TRCN needs its number. All three show **In review**.
3. **Review as the reviewer:**
   - Open `/admin/verification` and click each document. It opens on the page.
   - Approve two.
   - Reject one with a reason, e.g. "Number not readable".
4. **Check what the teacher sees:** the reason, and **Upload a new copy**. Upload again, then approve as the reviewer. Within a couple of seconds the teacher has the **✓ Verified** badge on the dashboard and public profile.
5. **Check a school:** request verification as the school, then approve or reject it on the same admin screen. A rejected school sees the reason and can request again.

*(This "✓ Verified teacher" badge is different from verifying your own email and phone: it needs ID, degree and TRCN reviewed by the team.)*

### 8. Notifications (Phase 3)
Alerts go to each account's **confirmed email** and **verified phone**, so use verified accounts.
1. **Trigger alerts:** apply as the teacher. The school's **bell** shows **1**. Open Mailpit (http://localhost:8035) to see the "New application" email.
2. **Check SMS:** as the school, shortlist and then **invite to interview**.
   - The teacher gets a bell alert and an "Interview invitation" email.
   - The SMS appears in the `pnpm dev` terminal, in a box starting `SMS to +234…` and containing "invites you to interview".
3. **Try the switches:** on the teacher's **Account** page, untick **Text messages for important moments** and save. Then have the school make an offer: the email arrives but no SMS.
4. **Clear the bell:** opening **Notifications** marks everything read.

### 9. Messages (Phase 3)
Use a verified teacher who has applied to a school's job (walkthrough 4).
1. **Start the chat:** as the school, open the candidate and click **Message teacher**. Write "Hi! Call me on 0803 555 1234" and send. Because it's before the interview, the number is replaced with **[contact hidden until interview]**.
2. **Reply as the teacher:** the **Messages** icon in the header shows **1**. Open it, or use **Message school** in My applications, and reply.
3. **Watch it refresh:** keep both windows open. New messages appear on the other side within about 5 seconds, with no reload.
4. **Share contacts after the interview invite:** as the school, shortlist and **invite to interview**, then send a phone number again. This time it's kept.
5. **Check the 10-minute reminder:** leave a message unread for 10 minutes. The other side gets a "New message" bell alert and an email (in Mailpit).
6. **Check read-only:** decline another candidate you've messaged. Their chat shows "the conversation is read-only".

### 10. Interview booking (Phase 3)
Use an application the school has moved to **Invite to interview** (walkthrough 4).
1. **Offer times as the school:** on the candidate page, the **Interview** card shows **Offer interview times**. Add two dates and times, choose **In person** with an address (or **Video call** with a link), add a note, and press **Send times**.
2. **Pick a time as the teacher:** the bell shows "Pick your interview time". In **My applications**, the Interview box lists the times. Press **Choose** on one.
3. **Check it's booked:**
   - The school gets "Interview booked" (bell and email).
   - Both dashboards show it under **Upcoming interviews**.
   - **Add to calendar** downloads a file that opens in Google, Apple or Outlook calendar.
4. **Cancel and re-offer:** either side presses **Cancel interview**, with an optional reason, and the other side is told. The school can then offer new times.
5. **Reminders:** both sides get a reminder 24 hours and 1 hour before. To see it without waiting, book a time about 1–2 hours ahead.

### 11. Reports and moderation (Phase 3)
You need a teacher and a school with a chat between them (walkthrough 9), an **admin account** (walkthrough 7: `admin:grant`), and verified accounts for reporting.
1. **Report something:**
   - Open a teacher's public profile (`/t/...`) or a job page in another account, and click **Report** at the bottom.
   - Choose a reason, e.g. **Scam, or asking for money**, add details if you like, and press **Send report**. It says "Thanks for telling us".
   - Report the same thing again and it says you already did.
   - In a chat, each message **from the other side** has a small **Report** link. Your own messages don't.
2. **Review as an admin:**
   - **Admin** (`/admin`) shows how many reports are waiting, and how many are urgent.
   - **Reports** lists each reported thing once, with the number of reports and the reasons. Scams, harassment, or anything reported by 3 or more people are marked **Urgent** and shown first.
   - Open one: you see the reported profile, job or full message, every report, and the history.
3. **Decide:** write a short note (it's only kept for the record), then choose one:
   - **Dismiss:** nothing wrong.
   - **Hide it:** the profile or job disappears from the site (its page shows "not found"), or the message shows as "removed" to both sides.
   - **Hide and suspend:** the account is signed out within seconds and can't sign in. For a job, the school's owners are suspended and all its jobs are hidden.
   - **Show it again** / **Reinstate the account:** undo.
   The buttons change to match what applies. For example, "Show it again" only appears while something is hidden.
4. **Who is told:**
   - Reporters get "We reviewed your report" (bell and email). The outcome is never shared.
   - The owner gets "Your job has been hidden" or "... is visible again". Their profile or job page also shows a red notice.
5. **Auto-hide:** have **3 different accounts** report the same profile. It's hidden straight away until an admin decides, and the teacher is told it's under review. **Dismiss** shows it again.
- **Rules worth trying:**
  - Reporting needs a confirmed email and a verified phone.
  - You can't report yourself, your own school's jobs, or your team's messages.
  - Admins can't decide on reports about themselves or their own school.

## Smoke tests

These scripts create fresh, fully verified test users each run and print a pass/fail line for every check. Run them against **production builds**:

```bash
# Terminal 1: API (its output goes to a file; notifications.sh reads SMS texts from it)
pnpm --filter @r2t/api build
cd apps/api && node dist/main.js > /tmp/r2t-api.log 2>&1

# Terminal 2: web app
pnpm --filter @r2t/web build && cd apps/web && npx next start -p 3000

# Terminal 3: run any of the smoke tests (Docker services must be up: Postgres + Mailpit)
export R2T_API_LOG=/tmp/r2t-api.log
bash scripts/smoke/auth.sh                   # Sign-up, sign-in, password reset, email + phone verification, the apply/publish gate
bash scripts/smoke/profiles-and-uploads.sh   # Phase 1: profile, uploads, privacy, school verification request
bash scripts/smoke/jobs.sh                   # Phase 2: posting, permissions, lifecycle, board, pay guidance
bash scripts/smoke/applications.sh           # Phase 2: apply, tracker, pipeline, notes, auto-decline
bash scripts/smoke/matching.sh               # Phase 2: jobs for you, suggested teachers, distance/level/visibility
bash scripts/smoke/views.sh                  # Phase 2: view counters (once a day, schools counted, bots ignored)
bash scripts/smoke/verification.sh           # Phase 3: documents, review queue, badge, school CAC review
bash scripts/smoke/notifications.sh          # Phase 3: in-app + email (Mailpit) + SMS alerts, preferences, no duplicates
bash scripts/smoke/messaging.sh              # Phase 3: chat per application, contacts hidden before interview, read-only after decline
bash scripts/smoke/scheduling.sh             # Phase 3: interview times, booking, calendar file, alerts, cancel + re-offer
bash scripts/smoke/reports.sh                # Phase 3: reporting, review queue, hide/suspend/restore/reinstate, auto-hide, alerts, admin pages
```

- **How they create users:** each test user is created the way a real one is: sign up, confirm the email via Mailpit, verify the phone, choose a role (`signin` in `scripts/smoke/lib.sh`).
- **Pauses:** sign-ups and phone codes are limited to 5 per minute, so the scripts pause for a minute when needed. Leave a minute between scripts too.
- **Expected result:** each ends with `PASSED n  FAILED 0`. The last full run passed **395+ checks** across 11 scripts.
- **Not covered:** Google sign-in can't be smoke-tested without real Google keys. Its logic is covered by unit tests.

> **Note:** the scripts add test schools, jobs and accounts (`u<phone>@test.example`) to your **development** database and Mailpit. That's harmless, but they'll appear on the local `/jobs` board, and their salaries count toward the pay guide once a subject has 5+ jobs. To start fresh, run `pnpm infra:down`, delete the Docker volumes, then `pnpm infra:up` and `db:migrate` again.

## Troubleshooting

| Problem | Fix |
|---|---|
| **"Network error"** on sign-in, and the terminal shows `ECONNREFUSED 127.0.0.1:4000` | The API hasn't started yet. Wait for `Ready 2 Teach API listening on :4000` (the first start can take several minutes on WSL). If it never appears, the computer may be out of memory: close other heavy apps, don't run `pnpm check` at the same time, and restart `pnpm dev` |
| "Too many requests" when signing up, signing in or sending a phone code | Wait one minute (limits: 5 sign-ups / 5 codes / 10 sign-ins per minute per computer) |
| Can't find the confirmation or reset email | Open Mailpit, http://localhost:8035. Is Docker running? (`pnpm infra:up`) |
| Phone code not shown on the page | Make sure you're on `pnpm dev`. Production builds never show codes. Otherwise look in the terminal for the `SMS to +234…` box |
| "This number is already verified on another account" | Each number belongs to one account. Use a different number for each test account |
| "Verify your email and phone first" when applying or publishing | **Account → Verify**: confirm the email (Mailpit) and verify the phone |
| Old test accounts (from before 23 Nov 2026) can't sign in | They used phone-code sign-in, which was removed. Create a new account |
| `pnpm check` fails with `ENOENT … generated/…` or tests fail with "0 passed" | Two checks ran at the same time. Wait for any other run to finish, then run `pnpm --filter @r2t/api exec prisma generate` and `pnpm check` again |
| Yellow `ColorZilla` / `cz-shortcut-listen` hydration warning | A browser extension changes the page. It's harmless; the app already ignores it |
| API won't start: "Invalid environment configuration" | Compare `apps/api/.env` with `apps/api/.env.example` for missing values |

## Useful places
- **Mailpit** (every email sent in development): http://localhost:8035
- **Database:** `docker exec -it r2t-dev-postgres-1 psql -U r2t -d r2t`. Examples:
  - `select email, "emailVerifiedAt", phone from "User" order by "createdAt" desc limit 5;` (latest accounts)
  - `select name, "publishedAt" from "OutboxEvent" order by "createdAt" desc limit 10;` (latest events and whether they were delivered)
- **API health:** http://localhost:3000/api/v1/health should return `{"status":"ok","db":"up"}`
