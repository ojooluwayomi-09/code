# 0004 — Self-hosted phone sign-in with one-time codes

**Status:** superseded for sign-in by [ADR 0012](0012-email-google-sign-in-phone-verification.md) (2026-11-23). Phone codes are still used to verify numbers.

**Decision.**
- Phone number + 6-digit SMS code (Termii in production, printed to console in dev).
- A 15-minute signed access token and a 30-day rotating refresh token, both in httpOnly SameSite=Lax cookies.
- CSRF defence is a required custom header on every state-changing request.
- Codes and refresh tokens are stored only as hashes.
- Limits: 60s resend gap, 5 codes per hour, 5 wrong attempts per code.

**Consequences.** No per-user auth vendor fees and works for teachers without email. SMS cost per sign-in is accepted. WhatsApp OTP can be added later as another adapter.
