# Online demo on Railway (temporary)

A **test copy** of Ready 2 Teach on the internet, so people like a supervisor can try it from any browser without installing anything. It stays a demo until the project is finished; the real launch is on Hostinger ([deploy-hostinger.md](deploy-hostinger.md)).

**How the demo differs from the real launch**
- **Texts:** no real SMS is sent. Phone codes appear on the page, the same as on your computer.
- **Emails:** no real emails are sent. They land in a password-protected **test inbox** (Mailpit) with its own web address.
- **Uploaded files:** photos, videos and documents are kept on a Railway disk, not Cloudflare R2.
- **Google sign-in:** hidden unless you add Google keys ([google-sign-in.md](google-sign-in.md)).

Railway's free trial gives $5 of credit. This demo (4 small services) uses roughly $5–10 a month, so you'll need the Hobby plan ($5/month) once the trial ends.

---

## What you'll create

| Service | What it is | Public address? |
|---|---|---|
| **Postgres** | The database | No |
| **mailpit** | The test inbox | Yes: to read emails |
| **api** | The NestJS server | Yes: for file uploads |
| **web** | The website | Yes: what people visit |

The names matter, because the services find each other by name. Use exactly `api`, `web` and `mailpit`.

---

## Step 1: Prepare the two app services

Railway already created **@r2t/api** and **@r2t/web** from GitHub. For each one:

1. **Rename it:** click the service → **Settings** → at the top, change the name to `api` (for @r2t/api) or `web` (for @r2t/web).
2. **Build and deploy settings:** enter these by hand in **Settings**. Railway's automatic builder doesn't understand this monorepo, and its config files are being retired (they stop working on 1 Jan 2027). Leave **Config-as-code → Railway config file** empty.

   | Setting | api | web |
   |---|---|---|
   | **Build → Builder** | Dockerfile | Dockerfile |
   | **Build → Dockerfile Path** | `infra/deploy/api.Dockerfile` | `infra/deploy/web.Dockerfile` |
   | **Build → Custom Build Command** | *(empty)* | *(empty)* |
   | **Build → Watch Paths** | `/apps/api/**` `/packages/**` `/pnpm-lock.yaml` | `/apps/web/**` `/packages/**` `/pnpm-lock.yaml` |
   | **Deploy → Custom Start Command** | `node dist/main.js` | `node apps/web/node_modules/next/dist/bin/next start apps/web --port 3000` |
   | **Deploy → Pre-deploy step** | `sh scripts/release.sh` | *(none)* |
   | **Deploy → Healthcheck Path** | `/api/v1/health` | `/` |

   The pre-deploy step on api is what creates the database tables. Don't skip it.
3. **Root directory:** in **Settings → Source**, the **Root Directory** must be **empty** (the whole repository), not `apps/api` or `apps/web`.
4. **Branch:** the branch you push to (`master` in this repository).

## Step 2: Add the database

**+ Add** (top right) → **Database** → **PostgreSQL**. Keep the name `Postgres`.

## Step 3: Add the test inbox

1. **+ Add** → **Docker Image** → type `axllent/mailpit` → press Enter.
2. Rename the service to `mailpit` (**Settings** → name).
3. **Variables** tab → **Raw Editor** → paste the following, choosing your own password instead of `choose-a-password`:
   ```
   MP_UI_AUTH=demo:choose-a-password
   MP_UI_BIND_ADDR=[::]:8025
   MP_SMTP_BIND_ADDR=[::]:1025
   ```
4. **Settings → Networking → Generate Domain**. When it asks for the port, enter **8025**.

The user name is `demo` plus the password you chose. Share them with your supervisor so they can read the test emails.

## Step 4: Give the website and API their addresses

- **web:** **Settings → Networking → Generate Domain**, port **3000**.
- **api:** **Settings → Networking → Generate Domain**, port **4000**.

## Step 5: The API's disk for uploaded files

**api** → right-click (or the **⋮** menu) → **Attach Volume** → mount path `/data`.

## Step 6: API settings (variables)

> **Use plain addresses, not `${{ ... }}` references, for the other services' addresses.** In our setup, Railway left some references unfilled: the website then received the text `https://${{RAILWAY_PUBLIC_DOMAIN}}` instead of an address. So first **deploy once** (step 8) to get the addresses, copy them from each service's **Settings → Networking**, and type them in. Every address must start with `https://`, except `MAILPIT_URL`, which uses `http://` and the internal name. `${{Postgres.DATABASE_URL}}` works fine as a reference.

You need three long random secrets. In a terminal on your computer, run this three times and copy each result:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**api** → **Variables** → **Raw Editor** → paste the block below. Replace the three `paste-…` values with your secrets, and the Mailpit password with yours. Replace each `<… address>` with the real one, e.g. `web-production-xxxx.up.railway.app`.

```
NODE_ENV=staging
ROLE=http
PORT=4000
TRUST_PROXY_HOPS=2
DATABASE_URL=${{Postgres.DATABASE_URL}}
WEB_ORIGIN=https://<web address>
COOKIE_SECURE=true
JWT_ACCESS_SECRET=paste-secret-1
OTP_HASH_SECRET=paste-secret-2
STORAGE_PROVIDER=local
STORAGE_LOCAL_DIR=/data/storage
STORAGE_SIGNING_SECRET=paste-secret-3
STORAGE_LOCAL_UPLOAD_URL=https://<api address>
SMS_PROVIDER=console
EMAIL_PROVIDER=mailpit
EMAIL_FROM=hello@ready2teach.ng
MAILPIT_URL=http://demo:choose-a-password@mailpit.railway.internal:8025
RAILWAY_RUN_UID=0
ADMIN_EMAILS=
```

- `NODE_ENV=staging` is what allows the demo-only parts (on-screen codes, test inbox, local files). Real production refuses to start with them.
- `RAILWAY_RUN_UID=0` lets the API write to the disk from step 5.
- `TRUST_PROXY_HOPS=2`: tells the API where each visitor's real IP is, so rate limits apply per person, not to the whole site. Use `2` when web's `API_INTERNAL_URL` is the API's **public** address (requests pass through Railway's edge twice). Use `1` if you switch it to the private address `http://api.railway.internal:4000`.
- `ADMIN_EMAILS` stays empty for now (see step 9).

## Step 7: Website settings (variables)

**web** → **Variables** → **Raw Editor** → paste:

```
PORT=3000
API_INTERNAL_URL=https://<api address>
NEXT_PUBLIC_SITE_URL=https://<web address>
NEXT_PUBLIC_DEMO_INBOX_URL=https://<mailpit address>
RAILWAY_DOCKERFILE_PATH=infra/deploy/web.Dockerfile
```

## Step 8: Deploy

Press the purple **Deploy** button at the top ("Apply N changes").

- **How long:** the first build takes about **5–10 minutes** per app. Each service turns green when it's ready.
- **Order:** **api** runs a "pre-deploy" step first, which creates the database tables. If api fails, open it → **Deployments** → the failed one → **View logs**.
- **Check:** open the **web** address (from web → Settings → Networking). You should see the Ready 2 Teach home page.

## Step 9: Make yourself an admin

1. On the demo site, **create an account** with your email.
2. **api → Variables:** set `ADMIN_EMAILS=your@email.com`. To add more people, separate the emails with commas.
3. Railway asks to redeploy. Press **Deploy**. The pre-deploy step makes those accounts admins. Accounts that don't exist yet are skipped, so you can add people again later.
4. Sign out and back in. You can now open `/admin`.

---

## What to send your supervisor

- **The website:** `https://<your web address>`
- **The test inbox:** `https://<your mailpit address>`, with user `demo` and your password. Account confirmation and password reset emails arrive here.
- A note that **phone codes appear on the page** (press **Use this code**), and that any made-up Nigerian number works, e.g. `0803 123 4567`. Each number can only be verified on one account.
- **The walkthroughs:** [docs/TESTING.md](../TESTING.md#walkthroughs). Skip the "start the app" part.

## Updating the demo

Every `git push` to that branch rebuilds the demo automatically. Railway only rebuilds the app whose files changed. Database changes are applied by the pre-deploy step.

## Troubleshooting

| What you see | What to do |
|---|---|
| api build fails at `pnpm install` | Usually a temporary network problem. Open the deployment → **⋮ → Redeploy** |
| api fails in **pre-deploy** with a database error | Check that `DATABASE_URL=${{Postgres.DATABASE_URL}}` is set and that Postgres is green |
| api crashes: "Invalid environment configuration" | The log names the variable. A secret shorter than 32 characters is the usual cause |
| Logs say **`TypeError: Invalid URL`**, or a variable shows `${{` in **Deployments → Details** | An address is missing `https://` or a reference wasn't filled in. Type the plain address (step 6) and redeploy |
| The site shows **"Network error"** when signing in | The website can't reach the API. Check that api is green and that web's `API_INTERNAL_URL` is exactly as in step 7. After changing a web variable, redeploy **web** (the address is built in) |
| No confirmation email in the test inbox | Check that the password in api's `MAILPIT_URL` matches mailpit's `MP_UI_AUTH`, and that both use `[::]` |
| Photo or video upload fails | Check that the api volume is mounted at `/data`, that `RAILWAY_RUN_UID=0` is set, and that `STORAGE_LOCAL_UPLOAD_URL` uses the api's own address |
| Test emails disappeared | Mailpit keeps emails only until it restarts. That's fine for a demo; send a new link |

## Not for real users

This demo deliberately shows phone codes on screen and keeps emails in a shared test inbox, so it's **only for testing**. Don't invite real teachers or schools to it. For the real launch, follow [deploy-hostinger.md](deploy-hostinger.md), which uses real SMS (Termii), real email (Resend) and file storage on Cloudflare R2.
