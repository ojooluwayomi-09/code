import { createHash, randomBytes } from 'node:crypto';

export interface GoogleAccount {
  sub: string;
  email: string;
  emailVerified: boolean;
}

/** Sign in with Google (OAuth 2.0 authorization code + PKCE). */
export interface GoogleOAuthPort {
  /** Where to send the browser. Keep `state` and `verifier` (in a short-lived cookie) for the callback. */
  start(redirectUri: string): { url: string; state: string; verifier: string };
  /** Swap the code Google returned for the person's verified account details. */
  finish(code: string, verifier: string, redirectUri: string): Promise<GoogleAccount>;
}
export const GOOGLE_OAUTH = Symbol('GOOGLE_OAUTH');

const b64url = (b: Buffer) => b.toString('base64url');

export class GoogleOAuthClient implements GoogleOAuthPort {
  constructor(private readonly opts: { clientId: string; clientSecret: string }) {}

  start(redirectUri: string) {
    const state = b64url(randomBytes(24));
    const verifier = b64url(randomBytes(32));
    const challenge = b64url(createHash('sha256').update(verifier).digest());
    const q = new URLSearchParams({
      client_id: this.opts.clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email',
      state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
    });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, state, verifier };
  }

  async finish(code: string, verifier: string, redirectUri: string): Promise<GoogleAccount> {
    // Server-to-server over TLS with our client secret: the returned access token can be trusted.
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: this.opts.clientId, client_secret: this.opts.clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: verifier }),
    });
    if (!tokenRes.ok) throw new Error(`Google token exchange failed (${tokenRes.status})`);
    const { access_token } = (await tokenRes.json()) as { access_token: string };
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${access_token}` } });
    if (!infoRes.ok) throw new Error(`Google userinfo failed (${infoRes.status})`);
    const info = (await infoRes.json()) as { sub: string; email?: string; email_verified?: boolean };
    if (!info.email) throw new Error('Google account has no email');
    return { sub: info.sub, email: info.email.toLowerCase(), emailVerified: info.email_verified === true };
  }
}
