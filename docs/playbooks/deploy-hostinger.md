# Deploying to Hostinger (VPS)

1. **Server:** Hostinger KVM 2 or higher, Ubuntu 24.04. Install Docker Engine + Compose plugin.
2. **DNS:** point the domain to Cloudflare, then an `A` record to the VPS IP (proxied). SSL mode "Full (strict)".
3. **Code:** clone the repo to `/opt/r2t`.
4. **Secrets:** in `infra/deploy/` create `.env.api`, `.env.web`, `.env.db` (never commit them).
   - `.env.api`: everything in `apps/api/.env.example` with production values. `NODE_ENV=production`, `COOKIE_SECURE=true`, `DATABASE_URL=postgresql://r2t:<pw>@postgres:5432/r2t`, `REDIS_URL=redis://redis:6379`, `SMS_PROVIDER=termii`.
     `WEB_ORIGIN=https://<domain>` (used for email links and the Google redirect). `TRUST_PROXY_HOPS=2` (Cloudflare + Caddy), so rate limits see each visitor's real IP.
     Google sign-in (optional): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, with `https://<domain>/api/v1/auth/google/callback` added as a redirect URI ([google-sign-in.md](google-sign-in.md)).
     Email: `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` (an address on a domain verified in Resend: add the DNS records Resend gives you in Cloudflare). SMS: `TERMII_API_KEY` and an approved `TERMII_SENDER_ID`.
     Storage: `STORAGE_PROVIDER=r2`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BUCKET`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BASE_URL` (see step 5). The API refuses to start in production with local storage or console SMS.
   - `.env.web`: `API_INTERNAL_URL=http://api:4000`, `NEXT_PUBLIC_SITE_URL=https://<domain>`.
   - `.env.db`: `POSTGRES_USER=r2t`, `POSTGRES_PASSWORD=<strong>`, `POSTGRES_DB=r2t`.
5. **File storage (Cloudflare R2):**
   - Create two buckets: `r2t-public` (photos, intro videos) and `r2t-private` (portfolio files, school documents). Never make the private one public.
   - Connect a custom domain to the **public** bucket only, e.g. `files.<domain>`, and use it as `R2_PUBLIC_BASE_URL=https://files.<domain>`.
   - Create an R2 API token with Object Read & Write on both buckets → `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`.
   - Add a CORS policy to **both** buckets so browsers can upload directly:
     ```json
     [{ "AllowedOrigins": ["https://<domain>"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
     ```
6. **Domain:** edit `Caddyfile` with the real domain.
7. **Start:** `docker compose -f infra/deploy/compose.prod.yml up -d --build`
8. **Migrate + seed (+ admins):** `docker compose -f infra/deploy/compose.prod.yml exec api sh scripts/release.sh`. It runs the migrations, the seed, and makes every email in `ADMIN_EMAILS` (in `.env.api`, comma-separated) an admin.
9. **Backups:** install `rclone` (R2 remote) and the cron line in `backup.sh`. Turn on weekly Hostinger VPS snapshots too.
10. **Check:** `https://<domain>/api/v1/health` returns `{"status":"ok","db":"up"}`.

Updating: `git pull && docker compose -f infra/deploy/compose.prod.yml up -d --build`, then the step 8 command.

**First reviewer (admin):** create an account on the live site, then run `docker compose -f infra/deploy/compose.prod.yml exec api node dist/cli/grant-admin.js <their email>`.
