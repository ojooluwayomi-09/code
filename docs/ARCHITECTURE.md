# Ready 2 Teach — Architecture

> **Status:** v0.2 (for review) · **Updated:** 14 Nov 2026 · **Stack:** Next.js 16 (web) + NestJS 12 (API) + PostgreSQL/PostGIS · **Companion:** [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) (where code lives and how changes stay safe)

---

## Executive summary

**What we are building.** Ready 2 Teach is a two-sided hiring marketplace for Nigerian schools and teachers. Teachers build a verified profile, schools post jobs, the system ranks matches, and both sides move through an apply → interview → hire pipeline with chat, interview booking and two-way ratings. A gigs marketplace (crash courses, marking, home lessons) follows once hiring works.

**How it is built.**
- **One codebase, one language.** TypeScript end to end, in a single monorepo. The web app and the API share the same data definitions, so they cannot drift apart.
- **One deployable backend, split into clear modules.** A "modular monolith" is cheaper and faster for a small team than microservices. Modules can still be split out later.
- **Cheap, predictable hosting.** One Hostinger VPS running Docker, with Cloudflare in front and Cloudflare R2 for files and backups. No per-user vendor fees.
- **Built for Nigeria.** Phone and OTP login, WhatsApp-first notifications, pages that load on low-end Android phones over 3G, money in naira, and compliance with the Nigeria Data Protection Act (NDPA 2023).

**Where we are (23 Nov 2026).** Phases 0–2 are complete: accounts and profiles, uploads, jobs with pay guidance, applying and the school pipeline, matching and view counters. In Phase 3, verification and badges (with the admin review queue) and notifications (in-app, email, SMS) are done, and sign-in has moved to Google or email + password with phone verification ([ADR 0012](adr/0012-email-google-sign-in-phone-verification.md)). Messages, interview booking, and reports and moderation followed, completing Phase 3 (28 Nov 2026). See the README for the current status and known gaps.

**Timeline.** About 14 weeks of build time from foundation to gigs (§13), followed by hardening and a Lagos pilot. These estimates assume a small team and will be re-checked at the end of each phase.

**Decisions needed from management** (§14): subscription prices after the pilot, and the go-ahead on the cost and risk items in §15.

---

## 1. Guiding principles

1. **Ship the hiring loop first.** Profile → job → match → apply → hire is the product. Everything else builds on that loop.
2. **Modular monolith, not microservices.** One NestJS API with strict internal module boundaries. We split out a service only when load or team size forces it ([ADR 0002](adr/0002-modular-monolith.md)).
3. **One language, one set of types.** Zod schemas in `packages/contracts` are shared by web forms and API validation ([ADR 0003](adr/0003-contracts-as-route-definitions.md)).
4. **Built for Nigeria.**
   - Phone number + OTP is the main login. Email is optional.
   - WhatsApp is the main notification channel. Email comes second and SMS is the fallback.
   - Public pages must load well on low-end Android over 3G: server rendering, under 150 KB of JavaScript, compressed media.
   - Money is stored as integer **kobo**, always NGN.
   - Times are stored in UTC and shown in `Africa/Lagos` (WAT).
   - NDPA 2023: explicit, versioned consent; PII encrypted at rest; data-subject access and deletion.
5. **Trust is a feature.** Verification, badges, ratings and reports are core domain models, not add-ons.
6. **Standalone now, SchoolsCompass-ready later.** We keep our own school records and verification. Each school has an optional `schoolsCompassId`, and all SchoolsCompass integration sits behind a single adapter.
7. **Change one thing without breaking another.** Module boundaries are enforced by CI, not by convention ([PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md)).
8. **Every external provider is replaceable.** SMS, WhatsApp, email, storage, ID checks and payments each sit behind an interface, with a fake version for development and tests.

---

## 2. System view

```mermaid
flowchart LR
  subgraph Clients
    T[Teacher - mobile web]
    S[School admin]
    A[Ops / Admin]
  end

  CF[Cloudflare - DNS, CDN, DDoS]
  CADDY[Caddy - HTTPS + routing]

  subgraph VPS["Hostinger VPS — Docker Compose"]
    WEB["web — Next.js (SSR pages)"]
    API["api — NestJS (REST /api/v1 + Socket.IO)"]
    WK["worker — NestJS (BullMQ consumers)"]
    PG[(PostgreSQL + PostGIS)]
    RD[(Redis: cache, queues, pub/sub)]
  end

  OBJ[(Cloudflare R2 - files & backups)]

  subgraph External
    WA[WhatsApp Cloud API]
    SMS[Termii - OTP & SMS]
    EM[Email - Resend / SES]
    ID[Dojah NIN check - off at MVP]
    PAY[Paystack - billing & gigs]
    SC[SchoolsCompass - later]
  end

  T & S & A --> CF --> CADDY
  CADDY -- "pages" --> WEB
  CADDY -- "/api/*, /socket.io/*" --> API
  WEB -- "server-to-server" --> API
  API --> PG & RD & OBJ
  WK --> PG & RD
  WK --> WA & SMS & EM & ID
  API --> SC
  T -. presigned upload .-> OBJ
  PAY -. webhooks .-> API
```

**Request flow**
- **Pages:** browser → Cloudflare → Caddy → Next.js. Server Components call the API server-to-server and forward the user's session cookie.
- **API calls and realtime:** Caddy sends `/api/*` and `/socket.io/*` **directly to NestJS on the same domain**. Cookies stay first-party, and WebSockets work, because Next.js rewrites cannot proxy WebSocket upgrades. *(Done in the Caddyfile. Where there's no Caddy, e.g. the Railway demo, the website forwards `/api/*` itself at request time: `apps/web/src/app/api/[...path]/route.ts`.)*
- **Slow work** (notifications, ID checks, media processing, score recalculation) goes onto Redis queues and runs in the `worker` process.

**One image, two roles.** `apps/api` builds into a single Docker image. `ROLE=http` runs REST + WebSocket and `ROLE=worker` runs queue consumers, so each role can be scaled or restarted on its own.

---

## 3. Repository layout (summary)

pnpm workspaces + Turborepo. Full layout and rules are in [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md).

```
code/
├─ apps/web          Next.js — teacher, school, admin and public pages
├─ apps/api          NestJS — REST, WebSocket, workers
├─ packages/contracts  Zod schemas, route definitions, enums, event payloads
├─ packages/domain     Pure business rules (pipeline, scoring, badges, strength)
├─ packages/api-client Typed client built from contracts
├─ packages/ui         Design tokens + generic components
├─ infra/              Local docker-compose; production Dockerfiles, Caddyfile, backups
└─ docs/               Architecture, structure, ADRs, playbooks
```

---

## 4. Technology choices

| Concern | Choice | Why |
|---|---|---|
| Web | **Next.js 16** (App Router), React 19 | SSR for SEO (public profiles and jobs) and fast first loads on mobile |
| UI | **Tailwind CSS + Radix / shadcn** | Accessible components. Brand tokens come from the landing page |
| Client data | **TanStack Query** + `@r2t/api-client` | Caching, retries, optimistic updates |
| Forms | **React Hook Form + Zod** | The same schema validates in the browser and the API |
| API | **NestJS 12** | Modules and dependency injection map cleanly to our domain boundaries |
| ORM | **Prisma 7** (`@prisma/adapter-pg`), multi-file schema | Type-safe with good migrations. Raw SQL for PostGIS and ranking |
| Database | **PostgreSQL 16 + PostGIS** | Relational marketplace data plus "within X km" queries |
| Queues / cache | **Redis + BullMQ** | Retries, scheduled jobs, Socket.IO adapter |
| Realtime | **Socket.IO** (NestJS gateway, Redis adapter) | Chat, typing, live application status |
| Files | **Cloudflare R2** (S3-compatible) | Hostinger has no object storage. No download fees. Private bucket for documents |
| Video | **Now (Phase 1):** direct upload from the phone to R2 (presigned PUT), checked in the browser for ≤ 60 s and ≤ 50 MB, played with `preload="none"`. YouTube/Vimeo links also accepted. **Before launch:** **server-side transcode in the worker** (ffmpeg, 720p, strips metadata such as GPS) | *Change from v0.1:* in-browser ffmpeg.wasm is a ~30 MB download and crashes low-end phones, which defeats the data-saving goal. Mux or Cloudflare Stream is the upgrade path if worker CPU becomes a bottleneck |
| Auth | **Self-hosted**: Google (OAuth + PKCE) or email + password (scrypt); email confirmed by link; phone verified by SMS code (Termii) and required, with a confirmed email, before applying or publishing. 15-min JWT access token + rotating refresh token, both in httpOnly cookies | No per-user vendor fees, familiar to users, and no SMS cost per sign-in; a real phone number still stands behind every hiring interaction. Can federate with SchoolsCompass SSO later ([ADR 0012](adr/0012-email-google-sign-in-phone-verification.md), replaces [0004](adr/0004-phone-otp-auth.md)) |
| ID check | **MVP: manual ops review** of an uploaded ID. **Later: Dojah** NIN + selfie behind flag `verification.autoIdCheck` | Avoids per-check cost during the pilot ([ADR 0006](adr/0006-manual-id-review-at-mvp.md)) |
| TRCN / degree / references | Manual review queue in the admin console | No reliable public APIs |
| WhatsApp | **Meta WhatsApp Cloud API** (approved templates) | Main channel for high-intent alerts |
| Email | **Resend** or **AWS SES** (React Email templates) | Transactional email |
| Payments | **Paystack**: termly subscriptions (after pilot), gig payments with split payouts | Nigerian standard |
| Search | Postgres (filters + PostGIS + scoring) → Meilisearch/Typesense when needed | Simple until volume needs more |
| Observability | **Sentry**, **pino** logs (PII-redacted), uptime checks. OpenTelemetry tracing added when a second server appears | Enough for one VPS without extra running cost |
| Analytics | **PostHog** (EU cloud, no PII in events) | Funnels: profile completion, apply rate, time-to-hire |
| CI/CD | **GitHub Actions** → container registry → deploy | |
| Hosting | **Hostinger KVM 2** (2 vCPU / 8 GB) running Docker Compose: Caddy, web, api, worker, Postgres, Redis. **Cloudflare** in front | A VPS can run the whole stack. Shared hosting cannot. Upgrade path in §12 |

---

## 5. Domain model

### 5.1 Modules (bounded contexts)

| Module | Responsibility |
|---|---|
| `identity` | Accounts, roles, phone-OTP sign-in, sessions and refresh rotation, consent records (NDPA) |
| `teachers` | Teacher profile ("storefront"), subjects, curricula, availability, portfolio, profile strength |
| `schools` | School accounts, members (owner / admin / recruiter), school profile |
| `verification` | **All** review-queue checks: teacher ID / degree / TRCN / references **and** school CAC / address checks. Badge tier calculation |
| `media` | Presigned uploads, file metadata, virus scan, transcoding, signed download URLs |
| `jobs` | Job posting wizard, templates, salary benchmarks, job lifecycle |
| `matching` | Candidate discovery, filters, match score, match reasons |
| `applications` | Application pipeline state machine, school notes, status history |
| `messaging` | Conversations, messages, attachments, WebSocket gateway, contact masking |
| `scheduling` | Interview slots, booking, ICS invites, reminders |
| `ratings` | Two-way ratings, eligibility, school reputation score |
| `notifications` | Event → channel routing (WhatsApp, email, SMS, in-app), preferences, quiet hours, templates |
| `trust-safety` | Reports, moderation actions, suspensions, audit log |
| `analytics` | Profile and job views, dashboard counters |
| `billing` | Plans and entitlements. Other modules only ask `BillingFacade.can(schoolId, action)`. Pilot: everyone on a free, unlimited plan |
| `gigs` *(Phase 5)* | Gig products, orders, Paystack payments, payouts, disputes. Anyone can buy |
| `schoolscompass` *(later)* | Adapter that links schools and pulls reputation and verified status |
| `admin` | Ops endpoints. Orchestrates other modules' facades and owns no tables |

*Change from v0.1: school verification moves from `schools` to `verification`, so ops have one review queue, one audit trail and one set of document-retention rules.*

Modules talk only through **facades** (synchronous reads) and **domain events** (side effects). No module touches another module's tables. Events are written to a **transactional outbox** in the same database transaction as the change and then relayed to BullMQ. A crash between "saved" and "notified" therefore can never lose a notification. *(New in v0.2.)*

### 5.2 Core entities (simplified)

```
── identity ──
User (id, phone UNIQUE, email?, roles[TEACHER|SCHOOL_MEMBER|BUYER|ADMIN], status, createdAt)
 ├─ ConsentRecord (type, version, grantedAt, withdrawnAt?)
 ├─ Session (refreshTokenHash, device, expiresAt, revokedAt?)
 └─ OtpChallenge (phone, codeHash, attempts, expiresAt)          # code never stored in plain text

── teachers ──
TeacherProfile (userId, slug, headline, bio, educationLevel, yearsExperience,
                homeLocation: geography(Point), stateCode, lgaCode, maxCommuteKm,
                salaryMinKobo, salaryMaxKobo, videoAssetId?, videoEmbedUrl?,
                profileStrength, badgeTier[NEW|VERIFIED|TOP_RATED], visibility, ratingAvg, ratingCount)
 ├─ TeacherSubject (subjectId, level[NURSERY|PRIMARY|JSS|SSS], yearsExperience)
 ├─ TeacherCurriculum (curriculum[NIGERIAN|BRITISH|IGCSE|MONTESSORI|AMERICAN|IB])
 ├─ AvailabilitySlot (weekday, startMin, endMin)
 └─ PortfolioItem (type[LESSON_PLAN|RESULTS|CERTIFICATE|OTHER], title, assetId, verifiedAt?)

── schools ──
School (id, slug, schoolsCompassId? UNIQUE, name, location: geography(Point), stateCode, lgaCode,
        curricula[], verificationStatus, reputationScore, ratingAvg, ratingCount)
 └─ SchoolMember (userId, schoolId, role[OWNER|ADMIN|RECRUITER])

── verification ──
VerificationCheck (subjectType[TEACHER|SCHOOL], subjectId,
                   type[GOV_ID|DEGREE|TRCN|REFERENCE|CAC|ADDRESS],
                   status[PENDING|IN_REVIEW|VERIFIED|REJECTED], provider, providerRef?,
                   evidenceAssetId?, evidenceDeleteAt?, reviewedBy?, reviewedAt?, encryptedPayload?)
Reference (teacherId, name, phone, relationship, status, respondedAt)

── jobs ──
Job (id, schoolId, slug, title, subjectId, levels[], curricula[], employmentType[FULL_TIME|PART_TIME|CONTRACT],
     salaryMinKobo, salaryMaxKobo, requiredSkills[], location, startDate,
     status[DRAFT|OPEN|PAUSED|CLOSED|FILLED], postedAt, closesAt)
JobTemplate, SalaryBenchmark (subject, level, stateCode, p25/p50/p75 Kobo)

── applications ──
Application (id, jobId, teacherId, status, coverNote, matchScore, createdAt)   UNIQUE(jobId, teacherId)
 ├─ ApplicationEvent (fromStatus, toStatus, actorId, at)    # audit trail behind the tracker
 └─ ApplicationNote (authorMemberId, body)                  # private to the school

── messaging / scheduling ──
Conversation (id, schoolId, teacherId, applicationId?)  └─ Message (senderId, body, assetId?, readAt)
InterviewSlot (schoolId, jobId?, startsAt, endsAt, mode[IN_PERSON|VIDEO|PHONE], bookedByApplicationId?)

── ratings / trust-safety / notifications / analytics / media / billing ──
Rating (raterId, rateeType[TEACHER|SCHOOL], rateeId, applicationId, context[TRIAL|TERM],
        scores JSONB, comment, visibleAt)                   UNIQUE(raterId, applicationId, context)
ReputationSnapshot (schoolId, score, weightsVersion, computedAt)
Report (reporterId, targetType, targetId, reason[FRAUD|WAGE_DISPUTE|HARASSMENT|SUSPICIOUS|OTHER], details, status)
ModerationAction, AuditLog (append-only)
Notification (userId, eventType, channel, payload, status, sentAt, providerRef, idempotencyKey)
NotificationPreference (userId, channel, eventType, enabled, quietHours)
ProfileView (teacherId, viewerSchoolId?, at)  → DailyStat (rolled up daily)
MediaAsset (id, ownerUserId, kind, visibility PUBLIC|PRIVATE, storageKey, mime, sizeBytes, status PENDING|READY|DELETED)  [scanStatus, transcodeStatus added with the worker]
Plan, Subscription, Entitlement

── gigs (Phase 5) ──
Gig (teacherId, type[CRASH_COURSE|CLUB|EXAM_MARKING|SUBSTITUTE|HOME_LESSONS], title, priceKobo, duration, …)
GigOrder (gigId, buyerId, status, paystackRef, amountKobo, platformFeeKobo, payoutStatus)
Payout

── core ──
FeatureFlag, OutboxEvent (id, type, payload, createdAt, publishedAt?)
```

Reference data (subjects, curricula, states and LGAs, salary bands) lives in seeded tables and is mirrored as constants in `packages/contracts`.

### 5.3 Application state machine

```
APPLIED → VIEWED → SHORTLISTED → INTERVIEW → OFFER → HIRED
   │         │          │            │         │
   └─────────┴──────────┴────────────┴─────────┴──→ REJECTED (by school) / WITHDRAWN (by teacher)
```

- Every transition goes through one use case. It checks legality with `packages/domain/application-pipeline`, writes an `ApplicationEvent`, and publishes `application.status_changed` through the outbox.
- `VIEWED` is set automatically the first time a school member opens the application.
- When a job moves to `CLOSED` or `FILLED`, open applications are rejected automatically with a polite notice, so no teacher is left waiting.
- `HIRED` opens a rating window (after a 2-week trial or at the end of term, configurable).

### 5.4 Badge tiers and profile strength

- **Profile strength** is a weighted checklist recalculated on each profile change: photo 10, bio 10, subjects 15, curricula 10, salary & commute 10, availability 10, video intro 15, portfolio 10, any verification 10. The API returns the score **and** the single next action that would raise it most.
- **Badge tiers:**
  - `NEW` is the default.
  - `VERIFIED` requires government ID + degree + TRCN, all reviewed.
  - `TOP_RATED` requires `VERIFIED`, at least 3 ratings, an average of at least 4.5, and no upheld reports.

---

## 6. Matching and discovery

The MVP uses deterministic SQL. It is explainable and fast enough at this scale.

1. **Hard filters:** subject and level; curriculum overlap; `ST_DWithin(teacher.homeLocation, job.location, maxCommuteKm × 1000)`; salary ranges overlap; profile visible; account active.
2. **Soft score (0–100):** weighted sum of subject experience, curriculum overlap, distance decay, salary fit, badge tier, profile strength, rating and recent activity. Weights are versioned (`MATCH_WEIGHTS_V1`) so we can A/B test them.
3. **Match reasons:** structured reasons (`SUBJECT`, `EXPERIENCE`, `DISTANCE`, `BUDGET_FIT`, `CURRICULUM`, `VERIFIED`) are shown as chips, for example "Teaches Mathematics • 6 yrs • 4 km away • Fits budget".
4. **Both directions:** schools search for teachers, and teachers get "jobs for you", both ranked by the same scorer.
5. **Later:** move scoring into Meilisearch/Typesense, or train a ranker on shortlist and hire outcomes.

**Privacy:** teacher home locations are stored precisely, but schools only ever see a rounded distance (to the nearest km), never an address.

---

## 7. Trust, safety and verification

```
Teacher uploads ID (NIN slip / voter's card / driver's licence)   → IN_REVIEW → ops compare to profile photo
Teacher uploads degree + TRCN certificate                          → IN_REVIEW → ops check names match across all three
School uploads CAC certificate / proof of address                  → IN_REVIEW → ops verify
Reference: WhatsApp/SMS link sent to referee → referee confirms    → VERIFIED
[Later, flag verification.autoIdCheck] NIN + selfie → worker → Dojah adapter → auto-match
Any decision → badge recomputed → owner notified
```

- **ID documents are sensitive data under the NDPA.** They are kept in a private R2 bucket, can be opened only by ops through short-lived signed URLs, and every view is audit-logged. The image is **deleted 90 days after the decision**, and the decision itself is kept. If NIN numbers are ever collected, they are field-encrypted (AES-256-GCM) with only the last 4 digits in plain text.
- **Honest badge wording:** "Verified teacher — TRCN & documents reviewed". We do not claim "ID verified" until the automated NIN check is on.
- **Ratings:** only parties to a hired application can rate; one rating per context; double-blind (both become visible together, or after 14 days).
- **School Reputation Score** is computed from teacher ratings (payment promptness, admin support, environment), weighted towards recent ratings. Weights are documented and versioned. SchoolsCompass data can be blended in later.
- **Reports** go to a moderation queue. Every action is recorded in an append-only audit log.
- **Anti-leakage:** chat masks phone numbers and emails until the application reaches `INTERVIEW`.

---

## 8. Communication and notifications

- **Chat:** Socket.IO namespace `/chat`, one room per conversation, Redis adapter. Messages are saved to Postgres before they are broadcast. Read receipts.
- **Notification pipeline:**
  1. A domain event arrives from the outbox at `notifications.router`.
  2. The router checks preferences and quiet hours (default 21:00–07:00 WAT, except OTPs).
  3. It enqueues one job per channel.
  4. Channel workers send through WhatsApp templates, email or SMS, with retries, an idempotency key and delivery-status webhooks. If a WhatsApp message fails, it falls back to SMS for critical events.
- **MVP events:** new matching job in radius, application status change, new message (only if still unread after 10 minutes), interview booked plus reminders at 24 h and 1 h, verification result, rating requested.
- **Interview booking:** the school publishes slots and the teacher books one. Both get an ICS invite and reminders. Google Calendar sync comes later.

---

## 9. Frontend (apps/web)

```
src/app/
├─ (marketing)/     landing, about, for-teachers, for-schools
├─ (auth)/          sign-in / sign-up (Google, email + password), forgot / reset password, confirm email
├─ onboarding/      teacher and school onboarding wizards
├─ teacher/         dashboard, profile, jobs-for-you, applications, messages, verification
├─ school/          dashboard, jobs, candidates, pipeline, messages, interviews, team
├─ admin/           verification queue, reports, reference data, users
├─ account/         settings, verify (email + phone), alerts, consent, data export / delete
├─ t/[slug]/        public teacher storefront (SSR, sitemap, JSON-LD Person)
└─ jobs/[slug]/     public job page (SSR, WhatsApp-friendly OG images, JSON-LD JobPosting)
```

- **Server Components by default.** Client components only where interaction needs them (wizards, chat, uploads).
- **Route protection:** `src/proxy.ts` (Next.js 16's replacement for `middleware.ts`) reads the session cookie and redirects by role. The API still enforces real authorization.
- **Design tokens** (teal `#00494B` / `#00686B`, gold `#E3A82A` / `#A87B15`, cream `#FAFAF7`, DM Sans) live in `packages/ui` as CSS variables, with a dark-mode set.
- **Performance budget:** under 150 KB of JS on first load for public pages, checked in CI. Images through `next/image`. Video loads only when tapped.
- **Public profiles:** indexable by Google with consent at sign-up and an opt-out switch. Public pages show name, photo, subjects, curricula, experience, badges, ratings, video and **area only (LGA/state)**. They never show the exact location, phone, email, salary expectations or documents.
- **Later:** a PWA (installable, offline shell), then possibly React Native reusing `contracts`, `domain` and `api-client`.

---

## 10. API conventions (apps/api)

- REST under `/api/v1`. Plural resource nouns. State changes are explicit actions (`POST /applications/:id/transition`).
- **Shared route definitions** ([ADR 0003](adr/0003-contracts-as-route-definitions.md)): each endpoint is declared once in `packages/contracts` (method, path, body, response). The controller and `api-client` both use it. There is no code-generation step. OpenAPI can be produced later from the same schemas for partners.
- **Errors:** RFC 7807 `problem+json` with stable `code` values. The UI switches on codes, never on message text.
- **Pagination:** cursor-based (`?cursor=&limit=`).
- **Authorization:** `RolesGuard` for roles, plus resource policies for ownership. A school member can act only on their own school's data, and a teacher only on their own.
- **Rate limiting:** `@nestjs/throttler` on Redis. OTP limits are much stricter: per phone and per IP, 5 attempts per code, 5-minute expiry.
- **Idempotency keys** on payment/order POSTs and on all webhooks.
- **Webhooks** (Paystack, WhatsApp, ID provider): verify the signature, store the payload, acknowledge quickly, then process from the queue.

---

## 11. Security and compliance checklist

- [ ] NDPA: versioned consent at sign-up, privacy policy, data-subject export and delete endpoints
- [ ] NDPA: Data Protection Officer named; NDPC registration/filing as applicable; records of processing
- [ ] NDPA cross-border transfers: R2, Sentry, PostHog and email providers documented with safeguards (contracts / adequacy)
- [ ] PII field encryption (NIN, DOB); secrets kept out of the repo (encrypted env via sops/age on the VPS); no PII in logs (pino redaction)
- [ ] Cookies httpOnly + Secure + SameSite=Lax; CSRF token on state-changing browser requests
- [ ] Helmet / CSP headers; strict CORS (web origin only)
- [ ] Upload checks: MIME + size limits; ClamAV scan before a file can be shared
- [ ] Audit log for admin actions, verification decisions and moderation
- [ ] Backups meet the recovery targets in §12; restore drill each quarter
- [ ] Dependabot + OWASP ZAP baseline in CI

---

## 12. Environments, delivery and operations

| Env | Purpose | Notes |
|---|---|---|
| `local` | Development | `pnpm infra:up`: Postgres 16, Redis, Mailpit (PostGIS image once matching needs it; MinIO optional via `infra:up:storage`). Uploads go to local disk (`STORAGE_PROVIDER=local`). OTPs printed to the API console |
| `staging` | QA / demos | Smaller copy of production. Provider sandboxes (Paystack test, WhatsApp test number). Can share the VPS until launch |
| `production` | Live | Hostinger VPS, Docker Compose, Cloudflare in front |

**CI pipeline (today):** install → build → typecheck → boundary + ownership checks → unit tests → migrations apply and match the schema. **Planned:** migrate (staging) → Playwright smoke tests → deploy. Production deploys only after staging passes.

**Backups and recovery targets** *(corrected in v0.2)*
- Today: a nightly encrypted `pg_dump` to R2, kept for 30 days, plus weekly VPS snapshots. This gives a **recovery point of up to 24 hours**. It is *not* point-in-time recovery.
- Before the pilot: add continuous WAL archiving to R2 (pgBackRest or WAL-G). Targets: **RPO ≤ 15 minutes, RTO ≤ 4 hours.**
- Files in R2 are already off the VPS, so losing the VPS loses no uploads.

**Single-server risk and upgrade path**
1. **Now:** one VPS. Any outage takes everything down. This is acceptable for the pilot when paired with tested restores.
2. **Growth:** move Postgres to its own VPS (or a managed Postgres) first. Then run web/api on two VPSs behind Cloudflare load balancing. The `worker` scales separately.

**Testing**
- Unit tests on domain rules (100% coverage) and use cases.
- Integration tests per module against real Postgres and Redis (Testcontainers).
- Playwright e2e on the critical journeys: teacher onboarding, job post, apply, shortlist, message, hire.

---

## 13. Delivery roadmap

Each phase ends with something demoable.

| Phase | Goal | Contents | Est. |
|---|---|---|---|
| **0 — Foundation** *(done)* | Skeleton runs end to end | Monorepo, Docker dev env, both apps, Prisma v1, CI + boundary checks, design tokens, landing page, `identity` reference module, VPS deploy | 1 wk |
| **1 — Accounts & profiles** *(done)* | Teachers and schools exist | Sign-in (phone OTP at first; Google / email + password since ADR 0012), roles, teacher onboarding + profile editor + strength, school onboarding, media uploads, video intro | 2 wks |
| **2 — Hiring loop** *(done)* | First real hire possible | Job wizard + salary benchmarks, matching with reasons, applying, tracker, school pipeline + notes, view counters | 3 wks |
| **3 — Trust & comms** *(done; references and WhatsApp deferred)* | Safe and sticky | Verification queue (ID, degree, TRCN, references, schools), badges, chat, interview booking, WhatsApp/email, reports, admin console | 3 wks |
| **4 — Reputation & billing** | Feedback loop, ready to charge | Two-way ratings, reputation score, Top Rated tier, billing with free pilot plan (paid plans behind a flag) | 2 wks |
| **5 — Gigs** | Second revenue stream | Gig products, Paystack payments and payouts, disputes | 3 wks |
| **6 — Hardening & launch** | Production ready | Load test, security + NDPA review, PITR backups, analytics funnels, Lagos pilot | 2 wks |

**Recommendation:** start Phase 5 only after the hiring loop has real users. It is a separate marketplace with money movement, and the pilot's feedback should shape it. The Lagos pilot can begin after Phase 4, with Phase 5 built in parallel.

---

## 14. Decisions

| # | Topic | Decision | Date | ADR |
|---|---|---|---|---|
| 1 | SchoolsCompass integration | **Separate for now.** Own school accounts and verification; optional `schoolsCompassId` + adapter slot for later | 14 Nov 2026 | — |
| 2 | How schools pay | **Free pilot (3–6 months), then termly subscriptions** with a free tier (1 active job) and paid tiers; optional "featured job" boosts. **No fee on hire** | 14 Nov 2026 | [0007](adr/0007-free-pilot-then-termly-plans.md) |
| 3 | Who can buy gigs | **Anyone** (schools, parents, individuals). `BUYER` role; users can hold several roles | 14 Nov 2026 | — |
| 4 | ID check | **No paid NIN check at MVP.** Manual review of ID + degree + TRCN with name match. Dojah kept behind a flag; switch on at the first impersonation report, when schools start paying, or on expansion beyond Lagos | 14 Nov 2026 | [0006](adr/0006-manual-id-review-at-mvp.md) |
| 5 | `VERIFIED` badge | Requires **ID + degree + TRCN** | 14 Nov 2026 | [0006](adr/0006-manual-id-review-at-mvp.md) |
| 6 | Hosting | **Hostinger KVM VPS** + Docker Compose, Cloudflare in front, R2 for files and backups | 14 Nov 2026 | — |
| 7 | Launch geography | **Lagos first** (Ikeja, Surulere/Yaba, Lekki/Ajah), then Abuja, Port Harcourt, Ibadan. New cities open by flag | 14 Nov 2026 | — |
| 8 | Public profiles | **Indexed by Google** with consent and an opt-out; no private data on public pages | 14 Nov 2026 | — |
| 9 | Gig commission | About **10–15%** platform fee, confirmed in Phase 5 | 14 Nov 2026 | — |
| 10 | Salary guidance | **Starting estimates, then real data.** Drafted estimates per level × subject (`apps/api/src/modules/jobs/salary-estimates.config.ts`, to be reviewed) until a subject + level + state has 5+ jobs from the last 12 months, then quartiles of real posted salaries | 21 Nov 2026 | — |
| 11 | Matching distance | **Measured from the centre of the teacher's LGA** to the school's LGA. No extra input from teachers, no geocoding cost, and a home is never pinpointed. Less precise inside large LGAs. Computed in `packages/domain/matching`, so **PostGIS isn't needed yet** | 21 Nov 2026 | — |
| 12 | Job limits during the pilot | **No limit on active jobs** while the free pilot runs. The free tier's "1 active job" limit (decision 2) arrives with billing in Phase 4 | 21 Nov 2026 | [0007](adr/0007-free-pilot-then-termly-plans.md) |
| 13 | Alerts | **In-app + email for everything; SMS (Termii) only for key moments**: interview invite, offer, hired. WhatsApp after Meta business verification | 22 Nov 2026 | — |
| 14 | Chat | **Refresh every few seconds (polling)** at launch; a live connection (WebSockets) later without changing the screens | 22 Nov 2026 | — |
| 15 | Reviewers | Admin accounts are granted with a command (`admin:grant <phone>`), never through the app. Reviewers can't review their own documents or schools | 22 Nov 2026 | [0006](adr/0006-manual-id-review-at-mvp.md) |
| 16 | Alert delivery | **Postgres is the queue for now**: `Notification` rows with `FOR UPDATE SKIP LOCKED` and back-off retries, sent by an in-process dispatcher. No BullMQ/Redis needed yet; listeners won't change when it's swapped in | 22 Nov 2026 | — |
| 17 | Sign-in | **Google or email + password**; phone verified by SMS code; **confirmed email + verified phone required before applying or publishing a job**. Phone-code sign-in removed | 23 Nov 2026 | [0012](adr/0012-email-google-sign-in-phone-verification.md) |
| 18 | Moderation | **Reports from verified accounts only; 3 separate reporters hide it automatically until reviewed.** Reviewers dismiss, hide, suspend (a job's school: its owners, and all its jobs hidden), restore or reinstate, always with a note. Suspension takes effect on the next request. Reporters are told it was reviewed, never the outcome | 28 Nov 2026 | — |

**Still open:**
- Subscription prices (to be set after the pilot from school feedback).

**Proposed in v0.2, needing sign-off:**
- Caddy routes `/api` and `/socket.io` straight to the API (§2).
- Server-side video transcoding instead of in-browser ffmpeg (§4).
- School verification moves into the `verification` module (§5.1).
- Transactional outbox for domain events (§5.1).
- WAL archiving for point-in-time recovery before the pilot (§12).

---

## 15. Key risks and lead times

| Risk | Impact | Mitigation |
|---|---|---|
| **WhatsApp Business verification and template approval** take days to weeks | Main notification channel unavailable at launch | Start Meta business verification in Phase 1. SMS and email fallbacks already exist |
| **SMS sender ID registration / DND rules** (Nigeria) | OTPs not delivered, so users cannot sign in | Register the Termii sender ID early and use the transactional/DND route for OTP. Monitor delivery rate |
| **Single VPS** | Full outage if the server fails | Tested restores, uptime alerts, and the upgrade path in §12 |
| **Manual verification doesn't scale** | Review backlog slows badges | Track queue time. Dojah switch-on criteria are already agreed (decision 4) |
| **Teacher impersonation / fake schools** | Loss of trust | Name matching across documents, school CAC check, reports queue, contact masking |
| **NDPA compliance gaps** | Regulatory fines and reputational damage | Checklist in §11; NDPA review in Phase 6 |
| **Low-end devices / data cost** | Teachers drop off during onboarding | JS budget in CI, server-side video, measure the onboarding funnel in PostHog |

---

## 16. Architecture Decision Records

Each significant decision is recorded in `docs/adr/NNNN-title.md` (context → decision → consequences).

| ADR | Title | Status |
|---|---|---|
| [0001](adr/0001-monorepo-pnpm-turborepo.md) | Monorepo with pnpm + Turborepo | Accepted |
| [0002](adr/0002-modular-monolith.md) | Modular monolith in NestJS | Accepted |
| [0003](adr/0003-contracts-as-route-definitions.md) | Shared route definitions instead of OpenAPI codegen | Accepted |
| [0004](adr/0004-phone-otp-auth.md) | Self-hosted phone-OTP auth with JWT cookies | Accepted |
| 0005 | WhatsApp-first notifications via BullMQ dispatcher | To write |
| [0006](adr/0006-manual-id-review-at-mvp.md) | Manual ID review at MVP; automated NIN check deferred | Accepted |
| [0007](adr/0007-free-pilot-then-termly-plans.md) | Free pilot, then termly school subscriptions | Accepted |
| 0008 | PostgreSQL + PostGIS + Prisma | To write |
| [0009](adr/0009-transactional-outbox.md) | Transactional outbox for domain events | Accepted |
| 0010 | Edge routing: Caddy sends `/api` and `/socket.io` directly to the API | Proposed |
| 0011 | Server-side video transcoding | Proposed |
| [0012](adr/0012-email-google-sign-in-phone-verification.md) | Google or email + password sign-in; phone verified separately | Accepted |
