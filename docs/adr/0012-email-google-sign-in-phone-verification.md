# 0012 — Sign in with Google or email + password; the phone is verified separately

**Status:** accepted · 2026-11-23 (replaces the sign-in part of [ADR 0004](0004-phone-otp-auth.md))

**Context.** Phone-code sign-in cost an SMS every time anyone signed in, was hard to use in development, and differs from what teachers and schools already know from platforms like Fiverr. We still want a real phone number behind every hiring interaction.

**Decision.**
- **Sign-in:** "Continue with Google" or email + password. There's no phone-code sign-in any more.
- **Passwords:** stored as scrypt hashes, at least 8 characters.
- **Email confirmation:** email accounts are signed in at once and confirm their address with a 48-hour link. Google accounts count as confirmed when Google says the email is verified.
- **Forgotten password:** a one-hour, single-use link. Using it also confirms the email and signs out every device.
- **Phone:** verified by a 6-digit SMS code bound to the account that asked for it. A number can only be verified on one account. Only verified numbers are stored.
- **The gate:** applying for a job or publishing one needs a confirmed email **and** a verified phone (`IdentityFacade.requireVerified`). Browsing and building a profile don't.
- **Google linking:** Google sign-in links to an existing account with the same email only when Google says the email is verified. New Google accounts accept the terms on the next screen.
- **Unchanged:** cookie-based sessions (15-minute access token, rotating 30-day refresh token) and CSRF protection.

**Consequences.**
- **Fewer SMS:** sign-in sends none. SMS is now only for phone verification and the key alerts (decision 13).
- **Who sees the phone:** schools see a *verified* phone from the interview stage, and SMS alerts only go to verified phones. Email alerts only go to confirmed addresses.
- **Google setup:** needs an OAuth client in Google Cloud ([playbook](../playbooks/google-sign-in.md)). Until it's configured, the button is hidden.
- **Old accounts:** accounts created with phone-code sign-in (development only) can't sign in any more. Create new ones.
- **Development:** the sign-in and verification screens show the SMS code on screen. The `/dev/sms/latest` endpoint answers only with the console SMS adapter, which production refuses to start with. Emails arrive in Mailpit.
