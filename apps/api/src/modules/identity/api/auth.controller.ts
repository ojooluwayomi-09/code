import { Body, Controller, Get, HttpCode, Inject, Post, Query, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  API_PREFIX, identityRoutes as routes, SESSION_COOKIES, type AuthProviders, type AuthResponse, type ChooseRolesRequest,
  type SessionUser, type StartPhoneVerificationResponse,
} from '@r2t/contracts';
import { InjectConfig, type AppConfig } from '../../../core/config/config.module';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, Public, SkipCsrf, type AuthUser } from '../../../core/security';
import { GOOGLE_OAUTH, type GoogleOAuthPort } from '../../../integrations';
import { googleNotConfigured } from '../identity.errors';
import { AccessTokenService } from '../infrastructure/access-token.service';
import { AcceptTermsUseCase, ChooseRolesUseCase, GetMeUseCase } from '../use-cases/account.use-cases';
import { GoogleSignInUseCase } from '../use-cases/google.use-case';
import { LogoutUseCase } from '../use-cases/logout.use-case';
import {
  ForgotPasswordUseCase, ResendEmailVerificationUseCase, ResetPasswordUseCase, SignInUseCase, SignUpUseCase, VerifyEmailUseCase, type AuthOutput,
} from '../use-cases/password-auth.use-cases';
import { ConfirmPhoneUseCase, StartPhoneVerificationUseCase } from '../use-cases/phone.use-cases';
import { RefreshSessionUseCase } from '../use-cases/refresh-session.use-case';
import { clearSessionCookies, setSessionCookies } from './session-cookies';

const OAUTH_COOKIE = 'r2t_oauth';
const OAUTH_PATH = `${API_PREFIX}/auth/google`;

/** Thin HTTP edge: validate with the contract, call one use case, set cookies. No business rules here. */
@Controller()
export class AuthController {
  constructor(
    private readonly signUpUseCase: SignUpUseCase,
    private readonly signInUseCase: SignInUseCase,
    private readonly forgotUseCase: ForgotPasswordUseCase,
    private readonly resetUseCase: ResetPasswordUseCase,
    private readonly verifyEmailUseCase: VerifyEmailUseCase,
    private readonly resendUseCase: ResendEmailVerificationUseCase,
    private readonly startPhoneUseCase: StartPhoneVerificationUseCase,
    private readonly confirmPhoneUseCase: ConfirmPhoneUseCase,
    private readonly googleUseCase: GoogleSignInUseCase,
    private readonly refreshSession: RefreshSessionUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly getMe: GetMeUseCase,
    private readonly acceptTermsUseCase: AcceptTermsUseCase,
    private readonly chooseRolesUseCase: ChooseRolesUseCase,
    private readonly tokens: AccessTokenService,
    @Inject(GOOGLE_OAUTH) private readonly google: GoogleOAuthPort | null,
    @InjectConfig() private readonly config: AppConfig,
  ) {}

  private signedIn(res: Response, out: AuthOutput): AuthResponse {
    setSessionCookies(res, out.tokens, this.config.COOKIE_SECURE);
    return { user: out.user, isNewUser: out.isNewUser };
  }

  private meta = (req: Request) => ({ userAgent: req.get('user-agent'), ip: req.ip });

  @Public()
  @Get(routes.providers.path)
  providers(): AuthProviders {
    return { google: this.google !== null };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post(routes.signUp.path)
  @HttpCode(200)
  async signUp(@Body(new ZodBody(routes.signUp.body)) body: { email: string; password: string }, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    return this.signedIn(res, await this.signUpUseCase.execute(body.email, body.password, this.meta(req)));
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post(routes.signIn.path)
  @HttpCode(200)
  async signIn(@Body(new ZodBody(routes.signIn.body)) body: { email: string; password: string }, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    return this.signedIn(res, await this.signInUseCase.execute(body.email, body.password, this.meta(req)));
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post(routes.forgotPassword.path)
  @HttpCode(200)
  async forgot(@Body(new ZodBody(routes.forgotPassword.body)) body: { email: string }): Promise<{ ok: true }> {
    await this.forgotUseCase.execute(body.email);
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post(routes.resetPassword.path)
  @HttpCode(200)
  async reset(@Body(new ZodBody(routes.resetPassword.body)) body: { token: string; password: string }, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.resetUseCase.execute(body.token, body.password);
    clearSessionCookies(res, this.config.COOKIE_SECURE); // every session was revoked; sign in with the new password
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post(routes.verifyEmail.path)
  @HttpCode(200)
  async verifyEmail(@Body(new ZodBody(routes.verifyEmail.body)) body: { token: string }): Promise<{ ok: true }> {
    await this.verifyEmailUseCase.execute(body.token);
    return { ok: true };
  }

  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @Post(routes.resendEmailVerification.path)
  @HttpCode(200)
  async resend(@CurrentUser() user: AuthUser): Promise<{ ok: true }> {
    await this.resendUseCase.execute(user.id);
    return { ok: true };
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post(routes.startPhoneVerification.path)
  @HttpCode(200)
  startPhone(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.startPhoneVerification.body)) body: { phone: string }): Promise<StartPhoneVerificationResponse> {
    return this.startPhoneUseCase.execute(user.id, body.phone);
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post(routes.confirmPhone.path)
  @HttpCode(200)
  confirmPhone(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.confirmPhone.body)) body: { phone: string; code: string }): Promise<SessionUser> {
    return this.confirmPhoneUseCase.execute(user.id, body.phone, body.code);
  }

  // ---- Google: plain browser redirects (not API calls) ----

  private get googleRedirectUri(): string {
    return `${this.config.WEB_ORIGIN}${OAUTH_PATH}/callback`;
  }

  @Public()
  @Get('auth/google')
  googleStart(@Res() res: Response): void {
    if (!this.google) throw googleNotConfigured();
    const { url, state, verifier } = this.google.start(this.googleRedirectUri);
    res.cookie(OAUTH_COOKIE, `${state}.${verifier}`, { httpOnly: true, secure: this.config.COOKIE_SECURE, sameSite: 'lax', path: OAUTH_PATH, maxAge: 10 * 60_000 });
    res.redirect(302, url);
  }

  /** Google sends the browser back here. Any failure goes back to sign-in with a friendly message. */
  @Public()
  @SkipCsrf()
  @Get('auth/google/callback')
  async googleCallback(@Query('code') code: string | undefined, @Query('state') state: string | undefined, @Req() req: Request, @Res() res: Response): Promise<void> {
    const [expectedState, verifier] = String(req.cookies?.[OAUTH_COOKIE] ?? '').split('.');
    res.clearCookie(OAUTH_COOKIE, { path: OAUTH_PATH });
    try {
      if (!this.google || !code || !state || !verifier || state !== expectedState) throw new Error('Invalid Google sign-in response');
      const account = await this.google.finish(code, verifier, this.googleRedirectUri);
      const out = await this.googleUseCase.execute(account, this.meta(req));
      setSessionCookies(res, out.tokens, this.config.COOKIE_SECURE);
      res.redirect(302, `${this.config.WEB_ORIGIN}/auth/continue`);
    } catch {
      res.redirect(302, `${this.config.WEB_ORIGIN}/sign-in?error=google`);
    }
  }

  // ---- Session ----

  @Public()
  @Post(routes.refresh.path)
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    try {
      const tokens = await this.refreshSession.execute(req.cookies?.[SESSION_COOKIES.refresh]);
      setSessionCookies(res, tokens, this.config.COOKIE_SECURE);
      return { ok: true };
    } catch (err) {
      clearSessionCookies(res, this.config.COOKIE_SECURE);
      throw err;
    }
  }

  @Public()
  @Post(routes.logout.path)
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.logoutUseCase.execute(req.cookies?.[SESSION_COOKIES.refresh]);
    clearSessionCookies(res, this.config.COOKIE_SECURE);
    return { ok: true };
  }

  @Get(routes.me.path)
  me(@CurrentUser() user: AuthUser): Promise<SessionUser> {
    return this.getMe.execute(user.id);
  }

  @Post(routes.acceptTerms.path)
  @HttpCode(200)
  acceptTerms(@CurrentUser() user: AuthUser): Promise<SessionUser> {
    return this.acceptTermsUseCase.execute(user.id);
  }

  @Post(routes.chooseRoles.path)
  @HttpCode(200)
  async chooseRoles(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.chooseRoles.body)) body: ChooseRolesRequest, @Res({ passthrough: true }) res: Response): Promise<SessionUser> {
    const updated = await this.chooseRolesUseCase.execute(user.id, body.roles);
    // Roles live inside the access token, so re-issue it right away.
    setSessionCookies(res, { accessToken: await this.tokens.sign(updated) }, this.config.COOKIE_SECURE);
    return updated;
  }
}
