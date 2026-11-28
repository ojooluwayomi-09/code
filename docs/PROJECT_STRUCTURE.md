# Ready 2 Teach — Project Structure & Change Safety

> **Status:** v0.2 (for review) · **Updated:** 14 Nov 2026 · Companion to [ARCHITECTURE.md](ARCHITECTURE.md)
>
> ARCHITECTURE.md explains **what** we build and **why**. This document defines **where every piece of code lives** and **the rules that let you change one feature without breaking others**. The rules are checked by tools in CI, not just written down.

---

## 1. The goal in one sentence

**Every feature lives in one folder, owns its own data, and talks to other features only through a small, declared public interface.** When you change a feature you edit that folder. The type checker, the boundary linter and the tests tell you right away if anything outside it is affected.

How this is achieved:

| Rule | What it prevents | How it is enforced |
|---|---|---|
| **R1. One feature = one module folder** (backend and frontend) | Logic for one feature scattered across the codebase | Folder conventions + code review |
| **R2. Modules expose a public API (`index.ts`); everything else is private** | Other features reaching into your internals and breaking when you refactor | `dependency-cruiser` rules in CI (`pnpm check:boundaries`) |
| **R3. Each module owns its database tables** | One feature's query breaking when another feature changes its schema | Prisma schema split per module + a CI script that checks model ownership |
| **R4. Side effects go through events, not direct calls** | e.g. changing notifications breaking applications; a notification lost when the server restarts | Domain events written to a transactional outbox (`UnitOfWork.run` + `EventBus`), delivered by `OutboxRelay` ([ADR 0009](adr/0009-transactional-outbox.md)); BullMQ from Phase 3 |
| **R5. Business rules are pure functions in `packages/domain`** | Rules buried in controllers or SQL, impossible to test in isolation | Package has zero dependencies on frameworks/DB; 100% unit-tested |
| **R6. API shapes are shared contracts (`packages/contracts`)** | Web and API silently disagreeing on data | Same Zod schema imported by both; TypeScript fails the build on a mismatch |
| **R7. External services sit behind adapters (ports)** | Switching Termii → another SMS provider touching business code | One interface per provider type; selected by env config |
| **R8. Tunable numbers live in config, not code** | Changing a match weight means hunting through logic | `*.config.ts` files per module, versioned |
| **R9. Risky or unfinished features sit behind feature flags** | Half-built features (e.g. gigs) affecting live users | `core/feature-flags` service, readable by web + api |
| **R10. Every module has tests at its boundary** | Silent regressions | Unit (domain), integration (module), e2e (critical journeys); CI blocks merge on failure |

---

## 2. Top-level layout

```text
code/
├─ apps/
│  ├─ web/                    # Next.js — all user interfaces
│  └─ api/                    # NestJS — REST, WebSocket, workers
├─ packages/
│  ├─ contracts/              # R6: request/response schemas, enums, reference data
│  ├─ domain/                 # R5: pure business rules (no framework, no DB)
│  ├─ api-client/             # typed client built from contracts' route definitions
│  ├─ ui/                     # design system: tokens + generic components
│  └─ config/                 # shared tsconfig base
├─ infra/
│  ├─ docker-compose.yml      # local dev services
│  └─ deploy/                 # Dockerfiles, prod compose, Caddyfile, backup scripts (Hostinger VPS)
├─ docs/
│  ├─ ARCHITECTURE.md
│  ├─ PROJECT_STRUCTURE.md    # this file
│  ├─ adr/                    # one file per architectural decision
│  └─ playbooks/              # step-by-step "how to change X" guides
├─ scripts/                   # repo tooling (ownership checks, seeding)
└─ package.json, pnpm-workspace.yaml, turbo.json, .dependency-cruiser.cjs
```

**Allowed dependency directions between packages and apps** (anything else fails CI):

```text
apps/web  ──► packages/ui, packages/api-client, packages/contracts, packages/domain
apps/api  ──► packages/contracts, packages/domain
packages/api-client ──► packages/contracts
packages/domain     ──► packages/contracts (types/enums only)
packages/contracts  ──► (nothing but zod)
packages/ui         ──► (nothing internal)
```

`apps/web` and `apps/api` never import from each other.

---

## 3. The feature catalogue

This is the master map. Each product feature has exactly one home on each side.

| Feature (from MVP brief) | API module `apps/api/src/modules/` | Web feature `apps/web/src/features/` | Pure rules `packages/domain/src/` | Owns tables |
|---|---|---|---|---|
| Sign-in / sessions / email + phone verification | `identity` | `auth` | — | User, AuthToken, OtpChallenge, Session, ConsentRecord |
| Teacher storefront | `teachers` | `teacher-profile` | `profile-strength/`, `slugs/` | TeacherProfile, TeacherSubject, AvailabilitySlot, PortfolioItem |
| Schools & team | `schools` | `school-account` | — | School, SchoolMember |
| Verification & badges (teachers **and** schools) | `verification` | `verification` | `badges/` | VerificationCheck, VerificationDocumentView *(Reference later)* |
| Files & video | `media` | `shared/upload` (helper; each feature owns its upload UI) | — | MediaAsset |
| Job posting wizard | `jobs` | `jobs` | `job-lifecycle/`, `salary-benchmarks/` | Job *(salary data computed from Job; JobTemplate later)* |
| Matching & discovery | `matching` | `discovery` | `matching/` | *(none; reads via facades / read views)* |
| Application tracker & pipeline | `applications` | `applications` | `application-pipeline/` | Application, ApplicationEvent, ApplicationNote |
| Messaging | `messaging` | `messaging` | `contact-masking/` | Conversation, Message |
| Interview booking | `scheduling` | `scheduling` | — | InterviewSlot |
| Two-way ratings & reputation | `ratings` | `ratings` | `reputation/` | Rating, ReputationSnapshot |
| Notifications (in-app/email/SMS; WhatsApp later) | `notifications` | `notifications` | — | Notification, NotificationPreference |
| Reports & moderation | `moderation` | `moderation` | `moderation/` (priority, auto-hide) | Report, ModerationAction |
| Dashboard counters | `analytics` | `analytics` | `analytics/` (bot filter) | PageView *(DailyStat roll-up later)* |
| School plans & limits | `billing` | `billing` | `entitlements/` | Plan, Subscription, Entitlement |
| Gigs (phase 5) | `gigs` | `gigs` | `gig-pricing/` | Gig, GigOrder, Payout |
| Admin console | `admin` (orchestrates other modules' facades) | `admin` | — | — |
| SchoolsCompass link (later) | `schoolscompass` | — | — | SchoolsCompassLink |
| Platform plumbing | `core/` (not a feature) | `shared/` | — | FeatureFlag, OutboxEvent |

> **Rule of thumb:** if you can't place new code in exactly one row of this table, the feature boundary is unclear. Decide the owner first (add an ADR if it's not obvious), then write code.

---

## 4. Backend (NestJS) structure

### 4.1 Layout

```text
apps/api/
├─ prisma/
│  ├─ schema/                     # R3: one schema file per module
│  │  ├─ _base.prisma             # generator + datasource
│  │  ├─ identity.prisma
│  │  ├─ teachers.prisma
│  │  ├─ applications.prisma
│  │  └─ ...
│  ├─ migrations/
│  └─ seed/                       # reference data: subjects, curricula, states, LGAs
├─ src/
│  ├─ main.ts                     # picks http or worker role from ROLE env
│  ├─ app.module.ts               # imports core + every feature module (only file that knows them all)
│  ├─ core/                       # cross-cutting plumbing, NO business logic
│  │  ├─ config/                  # typed env (Zod-validated at boot; app refuses to start if invalid)
│  │  ├─ database/                # PrismaService, transaction helper
│  │  ├─ events/                  # EventBus wrapper, event registry types
│  │  ├─ outbox/                  # OutboxEvent writer (same transaction) + relay to BullMQ
│  │  ├─ queue/                   # BullMQ setup, base processor
│  │  ├─ health/                  # liveness/readiness endpoints for Caddy and uptime checks
│  │  ├─ time/                    # clock abstraction (UTC in, WAT helpers) so tests can freeze time
│  │  ├─ security/                # auth guard, roles guard, current-user decorator, throttling
│  │  ├─ http/                    # exception filter (problem+json), pagination, interceptors
│  │  ├─ logging/                 # pino + PII redaction
│  │  └─ feature-flags/           # R9
│  ├─ integrations/               # R7: adapters to the outside world
│  │  ├─ sms/          sms.port.ts · termii.adapter.ts · console.adapter.ts
│  │  ├─ whatsapp/     whatsapp.port.ts · meta-cloud.adapter.ts · console.adapter.ts
│  │  ├─ email/        email.port.ts · resend.adapter.ts · mailpit.adapter.ts
│  │  ├─ storage/      storage.port.ts · r2.adapter.ts · local.adapter.ts (dev) · sigv4.ts
│  │  ├─ id-check/     id-check.port.ts · dojah.adapter.ts · fake.adapter.ts
│  │  └─ payments/     payments.port.ts · paystack.adapter.ts · fake.adapter.ts
│  └─ modules/                    # R1: one folder per feature
│     └─ applications/            # ← example, every module looks like this
│        ├─ README.md             # purpose, public API, events in/out, owned tables
│        ├─ index.ts              # R2: the ONLY file other modules may import
│        ├─ applications.module.ts
│        ├─ applications.facade.ts       # read/write methods other modules may call
│        ├─ applications.config.ts       # R8: tunables (e.g. rating window days)
│        ├─ api/                         # HTTP edge
│        │  ├─ applications.controller.ts
│        │  └─ school-pipeline.controller.ts
│        ├─ use-cases/                   # one file per user action
│        │  ├─ apply-to-job.use-case.ts
│        │  ├─ transition-application.use-case.ts
│        │  └─ add-school-note.use-case.ts
│        ├─ infrastructure/
│        │  └─ applications.repository.ts  # the only place that touches its Prisma models
│        ├─ events/
│        │  ├─ application-status-changed.event.ts   # events this module PUBLISHES
│        │  └─ on-job-closed.listener.ts             # events this module REACTS to
│        └─ __tests__/
│           ├─ apply-to-job.use-case.spec.ts
│           └─ applications.integration.spec.ts
└─ test/e2e/                      # API-level journey tests
```

### 4.2 Layers inside a module (dependency direction)

```text
api/ (controllers)  ──►  use-cases/  ──►  packages/domain (pure rules)
                              │
                              ├──►  infrastructure/ (own repository)
                              ├──►  other modules' facades (via their index.ts only)
                              └──►  integrations/* ports (never concrete adapters)
```

- **Controllers** are thin. They validate input with the contract schema, call one use case, and map the result to the response contract. They contain no `if` business logic.
- **Use cases** handle one user action each. They orchestrate: load data, apply domain rules, save, publish events. One file per action means a change to "apply to job" can't accidentally alter "withdraw application".
- **Repositories** are the only code that knows Prisma for that module. If the schema changes, only the repository changes.
- **Facades** are the module's public service methods for other modules, and they are deliberately small. Example: `TeachersFacade.getMatchingSnapshot(teacherId)` returns a plain object, never a Prisma entity.

### 4.3 How modules talk to each other

| Need | Mechanism | Example |
|---|---|---|
| "I need data from another feature now" | Call that module's **facade** (imported from its `index.ts`) | `matching` calls `TeachersFacade.searchCandidates(filters)` |
| "Something happened; others may care" | Publish a **domain event** through the outbox, inside the same DB transaction as the change | `applications` publishes `ApplicationStatusChanged`. `notifications`, `analytics` and `ratings` each listen. `applications` doesn't know they exist |
| Slow or external work | The outbox relay delivers the event to BullMQ; listeners run in the `worker` with retries | `notifications` listener → `send-whatsapp` job |

**Why the outbox:** if the app saved an application and then crashed before queueing the notification, the teacher would never hear about it. Writing the event row in the same transaction means it is either saved together with the change or not at all. The relay then delivers it at least once, so listeners must be idempotent (use the event `id` as the idempotency key).

Why this matters for change safety: if you rewrite how notifications are sent, the `applications` module is never touched or re-tested. If you add a brand-new reaction (e.g. "award a badge after 5 hires"), you add a listener in the owning module. Nothing existing changes.

**Events are contracts too.** Event payload types live in `packages/contracts/src/events/`. Changing a payload is a typed, visible change. Add fields freely; to remove or rename one, publish a `v2` event alongside `v1` until all listeners have moved.

### 4.4 Data ownership (R3)

- Each module's models live in its own `prisma/schema/<module>.prisma` file.
- A module's repository queries **only its own models**.
- Cross-module references are stored as **plain ID columns** (with a DB foreign key for integrity). We do **not** use Prisma `include` across modules. For example, an application holds `teacherId`; the teacher's name comes from `TeachersFacade`, not from joining `TeacherProfile` inside the applications repository.
- **Performance escape hatch:** the `matching` and `admin` read paths may use dedicated **read views** (SQL views or queries in their own module) that join across tables. These are read-only, documented in the module README, and covered by integration tests.
- `scripts/check-model-ownership.mjs` (runs in CI) fails if a module's code references a Prisma model owned by another module.

**Migrations use expand → migrate → contract:**
1. Add the new column/table. Old code keeps working.
2. Deploy code that writes to both or reads the new one.
3. Remove the old column in a later release.

This way no deploy breaks a running feature.

### 4.5 Adapters (R7)

```ts
// integrations/sms/sms.port.ts
export interface SmsPort {
  send(to: NigerianPhone, message: string): Promise<{ providerRef: string }>;
}
export const SMS_PORT = Symbol('SMS_PORT');
```

- Business code injects `SMS_PORT`, never `TermiiAdapter`.
- `SMS_PROVIDER=termii|console` in env chooses the implementation.
- Local dev and tests use the `console`/`fake` adapters, so you never send a real SMS or charge real money by accident.

Switching providers means writing one new adapter file and changing one env value.

---

## 5. Shared packages

### 5.1 `packages/contracts` — the agreement between web and API (R6)

```text
packages/contracts/src/
├─ common/           # Money (kobo), NigerianPhone, Pagination, ProblemDetails
├─ reference/        # subjects, curricula, states & LGAs, education levels
├─ identity/         # request-otp.schema.ts, verify-otp.schema.ts, ...
├─ teachers/         # teacher-profile.schema.ts, update-profile.schema.ts
├─ jobs/  applications/  matching/  messaging/  ...   # one folder per module
└─ events/           # domain event payloads
```

- Every schema is **Zod**. The API uses it for validation; the web uses it for form validation and typed responses.
- Change a field here and TypeScript immediately shows every web screen and API endpoint that is affected. That is your full impact list before you deploy.
- Enums (e.g. `ApplicationStatus`) are defined **once**, here.

### 5.2 `packages/domain` — business rules as pure functions (R5)

```text
packages/domain/src/
├─ application-pipeline/   transitions.ts (state machine), transitions.spec.ts
├─ matching/               score.ts, reasons.ts, weights.ts (v1), score.spec.ts
├─ badges/                 badge-tier.ts (VERIFIED = ID + degree + TRCN), spec
├─ profile-strength/       strength.ts, checklist.ts (weights), spec
├─ reputation/             school-reputation.ts, spec
├─ contact-masking/        mask-contacts.ts, spec
└─ gig-pricing/            fees.ts, spec
```

- **No imports from NestJS, Next.js, Prisma, or any I/O.** Input in, output out.
- Used by **both** the API (authoritative) and the web (instant feedback, e.g. live profile-strength bar while typing).
- **100% test coverage required** in CI. These rules are what users notice when they break.
- Tunable numbers (match weights, strength checklist points, badge thresholds) live in clearly named, **versioned** config objects in the same folder, e.g. `MATCH_WEIGHTS_V1`. To experiment, add `V2`, switch the reference, and keep `V1` for comparison.

### 5.3 `packages/ui` — design system

- Tokens taken from the landing page: teal `#00494B` / `#00686B`, gold `#E3A82A` / `#A87B15`, cream `#FAFAF7`, font DM Sans. Exposed as CSS variables, with light and dark sets.
- **Only generic components** live here: Button, Input, Card, Badge, Dialog, Stepper, ProgressBar, Avatar, EmptyState. They have no business words in them; a `MatchReasonChip` belongs in `features/discovery`.
- Restyling the product means editing tokens here; no feature code changes.

### 5.4 `packages/api-client`

- Builds typed calls from the route definitions in `packages/contracts` (ADR 0003): `api.call(identityRoutes.signIn, { email, password })`.
- Validates every response against the contract at runtime, so drift fails loudly instead of silently.
- Retries once after refreshing the session on a 401 (browser).

---

## 6. Frontend (Next.js) structure

```text
apps/web/src/
├─ app/                              # ROUTES ONLY: thin pages that compose features
│  ├─ (marketing)/page.tsx           # landing page
│  ├─ (auth)/sign-in/page.tsx
│  ├─ onboarding/                    # teacher & school onboarding wizards
│  ├─ account/                       # settings, consent, data export / delete (NDPA)
│  ├─ teacher/
│  │  ├─ layout.tsx                  # teacher shell + role guard
│  │  ├─ dashboard/page.tsx
│  │  ├─ profile/page.tsx
│  │  └─ applications/page.tsx
│  ├─ school/  admin/  gigs/
│  ├─ t/[slug]/page.tsx              # public teacher storefront (SEO)
│  └─ jobs/[slug]/page.tsx           # public job page (SEO, WhatsApp share)
├─ features/                         # R1: one folder per feature (see catalogue)
│  └─ applications/                  # ← example
│     ├─ index.ts                    # R2: public exports only
│     ├─ README.md
│     ├─ components/
│     │  ├─ ApplicationTracker.tsx   # the Applied → … → Hired visual
│     │  ├─ PipelineBoard.tsx        # school list-view pipeline
│     │  └─ StatusBadge.tsx
│     ├─ hooks/  use-applications.ts, use-transition-application.ts  (TanStack Query)
│     ├─ server/ get-applications.ts (server-side data loaders for Server Components)
│     └─ __tests__/
├─ shared/                           # app-wide glue, no feature logic
│  ├─ auth/        session helpers, role guard
│  ├─ api/         configured api-client instance, error handling
│  ├─ flags/       feature flag hook (R9)
│  └─ lib/         formatting: naira, WAT dates, phone numbers
└─ proxy.ts                          # route-level auth redirects (Next.js 16 name for middleware.ts)
```

Rules:
- **Pages in `app/` contain no business logic.** They fetch through a feature's `server/` loader and render the feature's components. Moving or redesigning a page never breaks the feature.
- Features import other features **only through `index.ts`**. Example: `features/messaging` may render `<StatusBadge>` from `features/applications`, but may not import `features/applications/hooks/...`.
- A feature never calls `fetch` directly. It uses `packages/api-client`, which is typed by the contracts.
- Status labels, pipeline stages and filter options come from `packages/contracts` enums. Adding a pipeline stage updates the dropdowns automatically.

---

## 7. Enforcement: the CI safety net

Every pull request runs these checks; **merge is blocked if any fail**:

| Check | Tool | Catches | Status |
|---|---|---|---|
| Build + type check (all apps & packages) | `pnpm build`, `pnpm typecheck` via Turborepo | Any contract change that breaks a consumer | In CI |
| Boundary rules | **dependency-cruiser** (`pnpm check:boundaries`) | Importing another module's internals, circular deps, `domain` importing a framework, modules importing concrete adapters | In CI |
| Data ownership | `scripts/check-model-ownership.mjs` | A module querying another module's tables | In CI |
| Unit tests | Vitest | Domain rules (100% coverage gate), use cases | In CI |
| Migration check | `prisma migrate deploy` + `prisma migrate diff --exit-code` | Schema changes without a migration | In CI |
| Style lint | ESLint | Code-style issues (boundaries are already enforced above) | Planned |
| Integration tests | Vitest + Testcontainers (real Postgres/Redis) | Module behaviour against a real DB | Planned (Phase 2) |
| E2E smoke | Playwright | Critical journeys still work end to end | Planned (Phase 2); manual curl/browser checks until then |
| Bundle budget | Next.js build output check | Public pages over 150 KB of first-load JS | Planned |
| Security | Dependabot + OWASP ZAP baseline | Known-vulnerable dependencies, missing security headers | Planned (before launch) |

**Turborepo only re-runs what changed.** If you touch only `features/ratings` and `modules/ratings`, CI rebuilds and tests those plus anything that depends on them. That keeps checks fast and tells you exactly what your change reaches.

Example boundary rules (`.dependency-cruiser.cjs`, simplified):

```js
forbidden: [
  { name: 'module-internals-are-private',
    from: { path: '^apps/api/src/modules/([^/]+)/' },
    to:   { path: '^apps/api/src/modules/([^/]+)/(?!index\\.ts$)', pathNot: '^apps/api/src/modules/$1/' } },
  { name: 'domain-is-pure',
    from: { path: '^packages/domain' },
    to:   { path: '@nestjs|next|@prisma|^apps/' } },
  { name: 'no-concrete-adapters-in-modules',
    from: { path: '^apps/api/src/modules' },
    to:   { path: '^apps/api/src/integrations/.+\\.adapter\\.ts$' } },
  { name: 'no-circular', from: {}, to: { circular: true } },
]
```

---

## 8. Feature flags (R9)

- Flags are stored in a `FeatureFlag` table and cached in Redis. The API exposes them at `GET /api/v1/flags`, and the web reads them with `useFlag('gigs.enabled')`.
- Each flag can be on/off globally, per role, or per user list (for pilot schools).
- Planned flags: `gigs.enabled`, `billing.paidPlans`, `cities.<state>`, `verification.autoIdCheck`, `notifications.whatsapp`, `matching.weightsV2`.
- A flag is removed (and its dead branch deleted) once the feature is fully launched. Each flag has an owner and a removal date in its description.

---

## 9. Per-module README template

Every module (API and web) starts with this file. It is the first thing to read before changing that feature.

```markdown
# <module name>

**Purpose:** one or two sentences.
**Owner:** <name>

## Public API (index.ts)
- `XFacade.method()` – what it returns, who uses it

## Events
- Publishes: `ApplicationStatusChanged` (when…)
- Listens to: `JobClosed` (does…)

## Owned tables
- Application, ApplicationEvent, ApplicationNote

## Config / tunables
- `RATING_WINDOW_DAYS` in applications.config.ts

## Depends on
- teachers (facade), jobs (facade), SMS port

## How to test
- `pnpm --filter api test applications`
```

---

## 10. Change playbooks (examples)

These go in `docs/playbooks/` and grow over time. Already written: [add-a-module.md](playbooks/add-a-module.md), [deploy-hostinger.md](playbooks/deploy-hostinger.md).

**Change how candidates are ranked**
1. Edit `packages/domain/src/matching/weights.ts` (or add `MATCH_WEIGHTS_V2` behind flag `matching.weightsV2`).
2. Update `score.spec.ts` expectations.
3. Run `pnpm test --filter domain`.

Nothing else changes: the API and UI just render whatever score and reasons come back.

**Switch SMS/WhatsApp/ID-check provider**
1. Add `integrations/<type>/<provider>.adapter.ts` implementing the port.
2. Add the provider's env vars to `core/config`.
3. Set `<TYPE>_PROVIDER=<provider>`.

No module code changes.

**Add a pipeline stage (e.g. "Trial Lesson" between Interview and Offer)**
1. Add the enum value in `packages/contracts` (`ApplicationStatus`).
2. Add the transitions in `packages/domain/application-pipeline/transitions.ts` and update the spec.
3. Write an expand-only Prisma migration for the enum.
4. Run the type check; it lists every place that switches on the status (tracker UI, notification templates).

**Add a new notification (e.g. "your profile was shortlisted")**
1. Add a listener in `modules/notifications/events/` for the existing event.
2. Add the WhatsApp/email template.

The publishing module is untouched.

**Remove or redesign a page**
1. Edit only `apps/web/src/app/...`.

Features and API are untouched.

---

## 11. Naming & code conventions

- **Files:** `kebab-case.ts`. React components are `PascalCase.tsx`. Suffixes show the role: `.controller`, `.use-case`, `.repository`, `.facade`, `.listener`, `.event`, `.port`, `.adapter`, `.schema`, `.config`, `.spec`.
- **One exported thing per file** for use cases, events and schemas.
- **Money:** always `kobo` integers (`priceKobo`), formatted only at the UI edge. **Dates:** UTC in the DB and API; WAT formatting only in the UI.
- **Responses** are always a JSON object or array, never a bare `null` (frameworks send an empty body for it). For "may not exist", wrap it: `{ profile: Profile | null }`.
- **Errors:** each module defines typed errors (`ApplicationNotFound`, `IllegalTransition`) mapped to stable API error codes. The UI switches on codes, never on message text.
- **No `any`.** Strict TypeScript everywhere (`strict`, `noUncheckedIndexedAccess`).
- **Commits:** Conventional Commits with the module as scope, e.g. `feat(applications): add trial stage`. This makes history searchable per feature.
- **Git:** short-lived branches off `main`; PRs need green CI; `main` always deployable to staging.

---

## 12. Build status

### Phase 0 (done)

Phase 0 builds the skeleton with all of the above **wired in from day one**. Every later module copies the `identity` pattern.

| Item | Status |
|---|---|
| Monorepo (pnpm + Turborepo), shared packages (`contracts`, `domain`, `api-client`, `ui`) | Done |
| Core plumbing: config, database, events, feature flags, health, http, logging, security, time | Done |
| SMS adapter (Termii + console) | Done; other adapters to follow per phase |
| `.dependency-cruiser.cjs` boundary rules | Done |
| `identity` reference module (README, facade, use cases, tests) | Done |
| Web shell: marketing, auth, onboarding, account, teacher/school areas, `proxy.ts` | Done |
| Deploy: Dockerfiles, production compose, Caddyfile, nightly backup | Done; Caddyfile must route `/api` and `/socket.io` to the API before chat (ARCHITECTURE §2) |
| `core/outbox` + `OutboxEvent` table | Done in Phase 2 ([ADR 0009](adr/0009-transactional-outbox.md)) |
| `scripts/check-model-ownership.mjs` in CI | Done |
| ADRs 0005, 0008, 0010, 0011 | To write (0009 done) |

### Phase 1 (done)

| Item | Status |
|---|---|
| `teachers` module: profile, strength, public page, photo/video/portfolio | Done |
| `schools` module: accounts, member roles, CAC verification request + certificate | Done |
| `media` module + storage port (local disk in dev, Cloudflare R2 in production) | Done |
| Web: profile editor, uploads (`shared/upload`), public page with SEO, school dashboard | Done |
| Video metadata stripping / transcoding (worker) | To do before launch |
| Team invites, ops verification review | Phase 3 |

### Phase 2 (done)

| Item | Status |
|---|---|
| `jobs` module: wizard, lifecycle (`domain/job-lifecycle`), public board + pages, salary guidance (`domain/salary-benchmarks`) | Done |
| Route definitions support `query` + `withQuery()` (GET filters) | Done |
| `applications` module: apply, teacher tracker, school pipeline + notes, auto-decline on job close | Done |
| Transactional outbox (`OutboxEvent`, `EventBus` + `UnitOfWork` + `OutboxRelay`, [ADR 0009](adr/0009-transactional-outbox.md)) | Done |
| `matching` module: jobs-for-you, suggested teachers (`domain/matching`, LGA-centre distance) | Done |
| `analytics`: profile and job view counters (`PageView`, once per viewer per day, bots ignored) | Done |

### Phase 3 (done)

| Item | Status |
|---|---|
| `verification` module: ID / degree / TRCN uploads, admin review queue (`/admin/verification`), document-view log, Verified badge via event, school CAC review, 90-day document deletion job | Done |
| Admin accounts: `admin:grant <email or phone>` command (no HTTP route) | Done |
| `notifications` module: in-app bell, email (Mailpit / Resend), SMS for key moments, preferences, Postgres-backed dispatcher with retries | Done |
| Sign-in reworked: Google or email + password, email confirmation, password reset, phone verification, apply/publish gate ([ADR 0012](adr/0012-email-google-sign-in-phone-verification.md)) | Done |
| `messaging`: school↔teacher chat per application (polling), contact masking until interview (`domain/messaging`), unread reminders | Done |
| `scheduling`: interview times, booking, `.ics` calendar file, 24h/1h reminders (`domain/scheduling`) | Done |
| `moderation` (planned as `trust-safety`): reports on profiles, jobs and messages; admin queue (`/admin/reports`) and home (`/admin`); dismiss / hide / suspend / restore / reinstate; auto-hide after 3 reporters (`domain/moderation`); alerts to reporters and owners | Done |
| Teacher references, WhatsApp alerts | Deferred (WhatsApp waits for Meta business verification) |
