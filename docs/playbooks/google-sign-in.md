# Setting up "Continue with Google"

The button appears on the sign-in page once `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set in `apps/api/.env`. This takes about 10 minutes and is free.

1. **Create a project:** go to https://console.cloud.google.com, then create or select a project, e.g. "Ready 2 Teach".
2. **Set up the consent screen:** **APIs & Services → OAuth consent screen**.
   - **App type:** External.
   - **App name:** Ready 2 Teach.
   - **Emails:** your support email and developer contact email.
   - **Scopes:** add `openid` and `.../auth/userinfo.email`.
   - **While testing:** add your own Google account under *Test users*, or press **Publish app** when you go live. These scopes don't need Google's review.
3. **Create the client:** **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - **Application type:** Web application.
   - **Authorised JavaScript origins:** `http://localhost:3000`, plus `https://<your domain>` for production.
   - **Authorised redirect URIs:**
     - `http://localhost:3000/api/v1/auth/google/callback`
     - `https://<your domain>/api/v1/auth/google/callback`
4. **Copy the keys:** put the **Client ID** and **Client secret** into `apps/api/.env` (and the production `.env.api`):
   ```
   GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   ```
5. **Restart the API.** The sign-in page now shows **Continue with Google**.

**How it works:** the API sends people to Google (with PKCE and a one-time state cookie), Google sends them back to `/api/v1/auth/google/callback`, and the API reads their verified email and signs them in.
- **New users:** accept the terms on the next screen.
- **Existing email accounts:** linked automatically if Google says the email is verified.

The redirect URI is built from `WEB_ORIGIN`, so it must exactly match one of the URIs you added in step 3.
