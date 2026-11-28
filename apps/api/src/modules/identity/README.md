# identity

**Purpose:** accounts, sign-in (Google or email + password), email confirmation, phone verification, sessions, roles and NDPA consent ([ADR 0012](../../../../../docs/adr/0012-email-google-sign-in-phone-verification.md)).
**Status:** reference implementation. Copy this layout for every new module.

## Public API (`index.ts`)
- `IdentityModule`
- `IdentityFacade.requireVerified(userId)`: throws `VERIFICATION_REQUIRED` (listing email/phone) unless the email is confirmed and the phone verified. Used before applying for and publishing jobs.
- `IdentityFacade.contacts(userIds)` → confirmed email and verified phone, for alerts
- `IdentityFacade.getUserSummary(userId)` → `{ id, phone (verified or null), roles, isActive } | null`
- `IdentityFacade.grantAdmin(emailOrPhone)`: used by the `admin:grant` command only
- Provides `SESSION_VERIFIER` (core's guard uses it to read the access cookie)
- **Moderation:** `IdentityFacade.suspend` / `reinstate` / `suspendedAmong`. Suspending ends every session, and `SuspendedUsers` (an in-memory list, reloaded every minute) makes access tokens fail on the next request.

## HTTP routes (defined in `packages/contracts/src/identity/routes.ts`)
| Route | Use case |
|---|---|
| `GET /auth/providers` | Is Google sign-in configured? |
| `POST /auth/signup` | `SignUpUseCase`: email + password (scrypt) + terms; signed in at once; sends the confirmation link |
| `POST /auth/login` | `SignInUseCase`: same error for a wrong password and an unknown email |
| `GET /auth/google` → `GET /auth/google/callback` | Browser redirects (PKCE + state cookie) → `GoogleSignInUseCase`: sign in, link by verified email, or create |
| `POST /auth/password/forgot` · `POST /auth/password/reset` | One-hour single-use link; reset confirms the email and signs out everywhere |
| `POST /auth/email/verify` · `POST /auth/email/resend` | 48-hour confirmation link |
| `POST /auth/phone/start` · `POST /auth/phone/confirm` | SMS code bound to the account: 60s gap, 5/hour/number, 5 wrong tries; one account per number |
| `POST /auth/refresh` · `POST /auth/logout` · `GET /auth/me` | Sessions |
| `POST /auth/terms/accept` | `AcceptTermsUseCase`: new Google accounts, or after the terms version changes |
| `POST /auth/roles` | `ChooseRolesUseCase`: TEACHER / SCHOOL_MEMBER / BUYER (never ADMIN) |

## Events
- Publishes: `identity.user_registered` (`method: PASSWORD | GOOGLE`), `identity.user_roles_changed`
- Listens to: nothing

## Owned tables (`prisma/schema/identity.prisma`)
User, AuthToken (email links), OtpChallenge (phone codes), Session, ConsentRecord

## Config / tunables
`identity.config.ts`: code lifetime, resend gap and attempt limits; token and link lifetimes.

## Security notes
- **Stored only as hashes:** passwords (scrypt), phone codes (keyed HMAC), and refresh and email-link tokens (SHA-256).
- **Access token:** 15 min, httpOnly cookie `r2t_access`. **Refresh token:** 30 days, httpOnly cookie `r2t_refresh`, rotated on every use.
- **Roles** are in the access token; changing roles re-issues it immediately.
- **Account emails** (confirm, reset) are sent directly through `EMAIL_PORT`, not via notifications (avoids a dependency loop).
- **Development:** `GET /dev/sms/latest` (integrations/sms) returns the last code, so screens can show it. It's 404 unless the console SMS adapter is in use, which production refuses.

## Depends on
core (config, database, events, clock, security), integrations (`SMS_PORT`, `EMAIL_PORT`, `GOOGLE_OAUTH`).

## How to test
`pnpm --filter @r2t/api test`
