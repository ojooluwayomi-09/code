# Ready 2 Teach

The right teacher, at the right school. A two-sided hiring marketplace for Nigerian schools and teachers, an initiative of SchoolsCompass. The launch city is Lagos.

| Read this | For |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the whole product is designed, with decisions and phases |
| [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) | Where code lives, and the rules that let you change one feature without breaking others |
| [docs/adr/](docs/adr/) | Individual decisions and why they were made |
| [docs/SETUP-GUIDE.md](docs/SETUP-GUIDE.md) | **Start here to run it on your computer.** Step-by-step for Windows and Mac, no coding needed |
| [docs/TESTING.md](docs/TESTING.md) | How to test: browser walkthroughs, smoke tests, `pnpm check` |
| [docs/playbooks/](docs/playbooks/) | Step-by-step guides: [add a module](docs/playbooks/add-a-module.md), [online demo on Railway](docs/playbooks/deploy-railway.md), [deploy to Hostinger](docs/playbooks/deploy-hostinger.md), [set up Google sign-in](docs/playbooks/google-sign-in.md) |

## Status

| Phase | State |
|---|---|
| 0 — Foundation | ✅ Done: monorepo, guardrails (boundary and data-ownership checks), CI, Hostinger deploy files |
| 1 — Accounts & profiles | ✅ Done (see the list below) |
| 2 — Hiring loop | ✅ Done: jobs (posting, pay guidance, jobs board), applying, tracker and school pipeline, matching, view counters |
| 3 — Trust & comms | ✅ Done: verification and badges · notifications · messages · interview booking · reports and moderation (teacher references and WhatsApp alerts deferred) |
| 4 — Reputation & billing · 5 — Gigs · 6 — Hardening & launch | Planned ([ARCHITECTURE §13](docs/ARCHITECTURE.md)) |

**What works today**
- **Sign-in:**
  - **Methods:** **Google** or **email + password** (with forgot-password by email).
  - **Verification** (**Account → Verify**): email is confirmed by a link; the phone is verified by an SMS code, and each number can belong to only one account. Both are required before applying for or publishing a job ([ADR 0012](docs/adr/0012-email-google-sign-in-phone-verification.md)). A yellow banner reminds unverified users.
  - **Roles:** teacher, school, or both.
  - **Sessions:** kept in secure cookies with silent refresh.
- **Teachers:**
  - a profile editor with a live strength meter
  - a profile photo (location data is stripped in the browser before upload)
  - a video intro, either an uploaded file (≤ 60 s, ≤ 50 MB) or a YouTube/Vimeo link
  - up to 10 private portfolio files
  - a public profile page at `/t/<name>` that Google can index. It never shows salary, commute distance, availability, exact location or portfolio files.
- **Schools:** create and edit a school, then request verification with a CAC number and an optional uploaded certificate.
- **Jobs:**
  - **Posting wizard:** schools post a job as a draft or publish it straight away. While they fill it in, it shows **typical monthly pay** for the subject and level, and says whether their offer is below, in line with, or above it.
  - **Job status:** schools can publish, pause, close, reopen or mark a job as filled.
  - **Public pages:** a jobs board at `/jobs` with subject, level and LGA filters, and a page for each job at `/jobs/<slug>` with Google for Jobs data. Neither ever shows the school's street address.
- **Applying and hiring:**
  - **Teachers:** apply from a job page with an optional note. A tracker at `/teacher/applications` shows each stage: Applied → Viewed → Shortlisted → Interview → Offer → Hired. Teachers can withdraw, or accept an offer.
  - **Schools:** see the candidates for each job, with "new" markers, and open each one's full profile. Pay, commute, availability and portfolio are shared only with schools the teacher applied to. Schools can shortlist, invite to interview, make an offer, hire or decline, and keep private team notes. The teacher's phone number appears once they're invited to interview.
  - **Closing a job:** when a school closes or fills a job, everyone still waiting is automatically marked "Not selected", so no teacher is left hanging.
- **Matching:**
  - **Teachers:** see **Jobs for you** on their dashboard and at `/teacher/jobs`. These are open jobs that fit their subjects, levels, travel distance and pay, best first.
  - **Schools:** see **Suggested teachers** on each job. These are public profiles that fit and haven't applied yet.
  - **Reasons:** both lists show why something matched, e.g. "Teaches Mathematics • 5 yrs • About 4 km away • Fits budget". Distance is measured between LGA centres, so nobody's address is ever used.
- **Verification (Phase 3):**
  - **Teachers:** upload a government ID, a degree and a TRCN certificate at `/teacher/verification`.
  - **Review team:** approves or rejects each one at `/admin/verification`, with the reason shown to the teacher. Every time a document is opened, it's recorded.
  - **Badge:** all three approved gives the **✓ Verified** badge on the profile, and the profile strength goes up.
  - **Schools:** CAC requests are reviewed on the same screen.
  - **Making someone a reviewer:** `pnpm --filter @r2t/api admin:grant <email or verified phone>`.
- **Notifications (Phase 3):**
  - **The bell:** an unread count in the header and a list at `/notifications`.
  - **Email:** for most alerts, sent to the account's **confirmed** email. In development they arrive in Mailpit at http://localhost:8035.
  - **SMS:** only for interview invites, offers and hires, and only to a **verified** phone.
  - **What triggers alerts:** new applications, every stage change, new matching jobs, and verification results.
  - **Switches:** email and SMS can each be turned off on `/account`.
  - **Document cleanup:** ID documents are deleted automatically 90 days after review.
- **Messages (Phase 3):**
  - **Chat per application:** between the school team and the teacher. **Message teacher** is on the candidate page and **Message school** in My applications. There's an inbox at `/messages` and an unread count in the header.
  - **Refresh:** new messages appear within about 5 seconds.
  - **Contacts hidden:** before the interview stage, phone numbers and emails typed into messages are hidden.
  - **Read-only:** once an application is declined or withdrawn.
  - **Reminders:** a message unread for 10 minutes triggers a "New message" alert (bell and email).
- **Interview booking (Phase 3):**
  - **Offering times:** once a candidate is invited to interview, the school offers up to 5 times (Lagos time) on the candidate page: in person, video or phone, with an address or link and notes.
  - **Picking one:** the teacher picks a time in My applications and can **Add to calendar**.
  - **Cancelling:** either side can cancel, and the school can then offer new times.
  - **Reminders:** both sides get one 24 hours and one 1 hour before (bell and email).
  - **Dashboards:** upcoming interviews show on both.
- **Reports and moderation (Phase 3):**
  - **Reporting:** a **Report** link on teacher profiles, job pages and messages from the other side. Reporting needs a verified account, and you get one report per thing and 10 a day. You can't report yourself or your own school.
  - **Review team:** `/admin` shows what's waiting. `/admin/reports` groups reports per thing, urgent first (scams, harassment, or 3+ reporters).
  - **Decisions:** dismiss, hide, hide and suspend the account (for a job: the school's owners, and all its jobs are hidden), show again, reinstate. Suspended people are signed out at once.
  - **Auto-hide:** anything reported by 3 different people is hidden until reviewed.
  - **Alerts:** reporters hear their report was reviewed, never the outcome. Owners hear when something of theirs is hidden or shown again, and see a notice on the page.
- **View counters:**
  - **Teachers:** a profile-views card on the dashboard (last 7 days, last 30 days, and how many schools looked).
  - **Schools:** views for each job on their jobs list.
  - **What's counted:** each person once a day. Search-engine crawlers, link previews and your own views don't count.

## Stack

Next.js 16 (`apps/web`) · NestJS 12 (`apps/api`) · PostgreSQL 16 · Prisma 7 · Redis · Zod 4 · Tailwind 4 · pnpm + Turborepo · TypeScript everywhere. Production runs on a Hostinger VPS with Docker, behind Cloudflare, with files in Cloudflare R2.

## Run it locally

> **New to this, or setting it up on a new computer?** Follow **[docs/SETUP-GUIDE.md](docs/SETUP-GUIDE.md)**. It's a step-by-step guide for Windows and Mac that assumes no coding background.

**You need:** Git, Node 24, pnpm 10 (`corepack enable`) and Docker Desktop, which must be running.

```bash
pnpm install
pnpm bootstrap    # one time: creates .env files, starts Postgres/Redis/Mailpit, builds packages, creates tables, seeds
pnpm dev          # web http://localhost:3000 · api http://localhost:4000
```

`pnpm bootstrap` is safe to run again; it never overwrites existing `.env` files. After pulling new code that adds migrations, run `pnpm --filter @r2t/api db:deploy` (or just `pnpm bootstrap` again).

Open http://localhost:3000/sign-in and **create an account** with any email and password. Development sends nothing real:
- **Email confirmation links** arrive in **Mailpit**: http://localhost:8035.
- **Phone codes** (Account → Verify) are **shown on the page**.

To apply for or publish a job, the email must be confirmed and the phone verified. Google sign-in appears once it's configured ([playbook](docs/playbooks/google-sign-in.md)).

> On Windows with WSL, the first API start can take a few minutes. **Wait for `Ready 2 Teach API listening on :4000`** before signing in. Until then the site shows "Network error". The project lives on the Windows drive (`/mnt/c`), which is slow for WSL; moving it into the Linux home folder (e.g. `~/code`) makes builds several times faster.

### Ports

The services run on unusual ports so they don't clash with other projects. Everything is bound to `127.0.0.1`.

| Service | Port | Notes |
|---|---|---|
| Web (Next.js) | 3000 | Forwards `/api/*` to the API, so the browser only talks to one origin |
| API (NestJS) | 4000 | `http://localhost:4000/api/v1/health` |
| Postgres | 5442 | user/password/db `r2t` |
| Redis | 6389 | |
| Mailpit | 8035 (inbox UI), 1035 (SMTP) | Catches dev emails |
| MinIO (optional) | 9010 / 9011 | Only with `pnpm infra:up:storage`. Not needed: dev uploads use local disk |

### File uploads in development

With `STORAGE_PROVIDER=local` (the default), uploaded files are saved to `apps/api/.storage/` and served by the API through signed links. To test against Cloudflare R2 instead, set `STORAGE_PROVIDER=r2` and the `R2_*` values in `apps/api/.env`, as described in the deploy playbook.

The upload flow works like this:
1. The browser asks the API for an upload link.
2. The browser sends the file straight to storage.
3. The API confirms the file arrived and checks its size.
4. The feature attaches the file, e.g. as the profile photo.

See [apps/api/src/modules/media/README.md](apps/api/src/modules/media/README.md).

## Commands

| Command | What it does |
|---|---|
| `pnpm bootstrap` | One-time local setup (env files, Docker services, tables, seed). Safe to re-run |
| `pnpm dev` | Run web + API with reload (shared packages are built once at start; restart after editing `packages/*`) |
| `pnpm dev:all` | Same, plus live rebuilding of the shared packages. Heavier: use it only when editing `packages/*` |
| `pnpm build` | Production build of everything |
| `pnpm check` | **Run before every push.** Typecheck, boundary rules, data-ownership check and all tests (same as CI) |
| `pnpm test` | Unit tests only (the domain package requires 100% coverage) |
| `pnpm infra:up` / `pnpm infra:down` | Start / stop the Docker services. Data is kept in Docker volumes |
| `pnpm --filter @r2t/api db:migrate` | Apply migrations; after editing `apps/api/prisma/schema/*.prisma`, this creates a new one |
| `pnpm --filter @r2t/api db:seed` | Insert default feature flags |
| `pnpm --filter @r2t/api admin:grant <email or phone>` | Make an existing account a reviewer (admin). There's no button for this, on purpose |
| `bash scripts/smoke/<name>.sh` | Smoke tests against the running app: see [docs/TESTING.md](docs/TESTING.md) |
| `pnpm format` | Prettier |

## Layout

```text
apps/web            Next.js: thin pages in src/app compose features in src/features/<feature>
apps/api            NestJS: src/core (plumbing) · src/integrations (SMS, email, Google, storage) · src/modules/<feature>
  prisma/schema/    one .prisma file per module (each module owns its tables)
packages/contracts  request/response schemas, enums, reference data, route definitions (shared by web + API)
packages/domain     pure business rules: pipeline, badges, profile strength, job lifecycle, pay guidance, matching, slugs (100% tested)
packages/api-client typed fetch client built from the contracts' route definitions
packages/ui         brand tokens + generic components
infra/              docker-compose for local dev · deploy/ for Hostinger (Dockerfiles, compose, Caddy, backups)
scripts/            repo checks (model ownership) · smoke/ end-to-end smoke tests
docs/               architecture, structure rules, ADRs, playbooks, TESTING.md
```

API modules today:
- `identity`: sign-up/sign-in (email + password, Google), email and phone verification, sessions, roles
- `jobs`: postings, lifecycle, jobs board, salary guidance
- `applications`: applying, the tracker, the school pipeline and notes
- `matching`: jobs for you, suggested teachers (no tables; reads via facades)
- `analytics`: profile and job view counters
- `verification`: documents, review queue, badge decisions
- `notifications`: in-app, email and SMS alerts with retries
- `messaging`: school↔teacher chat per application, contact masking, unread reminders
- `scheduling`: interview times, booking, calendar files, reminders
- `teachers`: profiles, files, public page
- `schools`: accounts, team roles, verification requests
- `media`: uploads

Each module has a README listing its public API, routes, events and tables.

## Known limitations (to fix before public launch)

- **Uploaded videos keep their original metadata,** which can include where they were recorded. Photos are cleaned in the browser; videos need server-side processing (ffmpeg in the worker, Phase 3). Until then, consider telling teachers to record indoors or to use a YouTube/Vimeo link.
- **No video compression yet.** Videos are limited to 60 s and 50 MB, and teachers are advised to upload on Wi-Fi.
- **Abandoned uploads** (started but never completed) are not cleaned up yet. This needs a scheduled worker job.
- **Pay guidance starts from drafted estimates.** Review the numbers in `apps/api/src/modules/jobs/salary-estimates.config.ts`. They're replaced automatically by real data once 5+ jobs exist for a subject and level.
- **Terms and Privacy pages are placeholders.** They need legal text (NDPA) before launch.
- **Not built yet:**
  - inviting school team members
  - teacher references
  - changing your sign-in email
  - deleting your account (NDPA)
- **Google sign-in needs keys.** Create a Google OAuth client before launch ([playbook](docs/playbooks/google-sign-in.md)); until then only email + password shows.
- **Production email and SMS need accounts.** Verify the sending domain in Resend and get a Termii sender ID approved ([deploy playbook](docs/playbooks/deploy-hostinger.md)).
- **CI does not yet include** ESLint style rules, database integration tests or Playwright end-to-end tests. Boundaries, data ownership, types, unit tests and migrations are checked.

## Deploying

See [docs/playbooks/deploy-hostinger.md](docs/playbooks/deploy-hostinger.md). It covers the VPS, Cloudflare, R2 buckets and CORS, secrets, migrations and backups.
