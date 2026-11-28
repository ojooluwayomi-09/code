# auth (web feature)

**Purpose:**
- sign-in and sign-up: Google, or email + password ([ADR 0012](../../../../../docs/adr/0012-email-google-sign-in-phone-verification.md))
- forgot / reset password and email confirmation
- account verification (email + phone)
- terms consent for new Google accounts, role selection and sign-out
- the session helpers pages use

**Talks to:** API `identity` module via `identityRoutes` in `@r2t/contracts`. Google sign-in is a plain link to `GOOGLE_SIGN_IN_PATH`, because the API does the redirects.

- `index.ts` (client components):
  - `AuthForm`: sign in / create account
  - `ForgotPasswordForm`, `ResetPasswordForm`, `VerifyEmail`, `AcceptTerms`
  - `VerifyAccount`: Account → Verify, with email status and phone code. In development it shows the SMS code on screen.
  - `ChooseRoles`, `SignOutButton`
- `server/index.ts` (Server Components only):
  - `getSession()`
  - `requireSession({ role })`: redirects to sign-in, terms or onboarding as needed
  - `getAuthProviders()`

Pages: `/sign-in` (`?mode=signup`), `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/continue` (after Google), `/onboarding/terms`, `/onboarding/roles`, `/account/verify`. The "verify first" banner and error helper live in `shared/auth/`.
