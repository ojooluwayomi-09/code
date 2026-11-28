import type { CookieOptions, Response } from 'express';
import { SESSION_COOKIES } from '@r2t/contracts';
import { IDENTITY_CONFIG } from '../identity.config';
import type { IssuedTokens } from '../identity.types';

const base = (secure: boolean): CookieOptions => ({ httpOnly: true, secure, sameSite: 'lax' });
// Site-wide so the web proxy can refresh expired sessions before pages render. Still httpOnly.
const REFRESH_PATH = '/';

export function setSessionCookies(res: Response, tokens: Partial<IssuedTokens>, secure: boolean): void {
  if (tokens.accessToken) {
    res.cookie(SESSION_COOKIES.access, tokens.accessToken, { ...base(secure), path: '/', maxAge: IDENTITY_CONFIG.accessTokenTtlSeconds * 1000 });
  }
  if (tokens.refreshToken) {
    res.cookie(SESSION_COOKIES.refresh, tokens.refreshToken, { ...base(secure), path: REFRESH_PATH, maxAge: IDENTITY_CONFIG.refreshTokenTtlDays * 86_400_000 });
  }
}

export function clearSessionCookies(res: Response, secure: boolean): void {
  res.clearCookie(SESSION_COOKIES.access, { ...base(secure), path: '/' });
  res.clearCookie(SESSION_COOKIES.refresh, { ...base(secure), path: REFRESH_PATH });
}
