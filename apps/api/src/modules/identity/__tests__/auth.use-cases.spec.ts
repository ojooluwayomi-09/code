import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import { IdentityFacade } from '../identity.facade';
import { AccessTokenService } from '../infrastructure/access-token.service';
import { SuspendedUsers } from '../infrastructure/suspended-users';
import { AuthEmails } from '../use-cases/auth-emails';
import { GoogleSignInUseCase } from '../use-cases/google.use-case';
import {
  ForgotPasswordUseCase, ResetPasswordUseCase, SignInUseCase, SignUpUseCase, VerifyEmailUseCase,
} from '../use-cases/password-auth.use-cases';
import { ConfirmPhoneUseCase, StartPhoneVerificationUseCase } from '../use-cases/phone.use-cases';
import { RefreshSessionUseCase } from '../use-cases/refresh-session.use-case';
import { StartSession } from '../use-cases/start-session';
import { FakeClock, FakeEmail, FakeEvents, FakeOtps, FakeSessions, FakeSms, FakeTokens, FakeUsers, fakeTokens, testConfig } from './fakes';

const PHONE = '+2348031234567';
const codeOf = async (p: Promise<unknown>) => {
  const err = await p.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(AppError);
  return (err as AppError).code;
};

describe('accounts: email + password, Google, phone verification', () => {
  let clock: FakeClock, users: FakeUsers, sessions: FakeSessions, tokens: FakeTokens, email: FakeEmail, sms: FakeSms, otps: FakeOtps, events: FakeEvents;
  let signUp: SignUpUseCase, signIn: SignInUseCase, forgot: ForgotPasswordUseCase, reset: ResetPasswordUseCase, verifyEmail: VerifyEmailUseCase;
  let suspended: SuspendedUsers;
  let startPhone: StartPhoneVerificationUseCase, confirmPhone: ConfirmPhoneUseCase, google: GoogleSignInUseCase, refresh: RefreshSessionUseCase, facade: IdentityFacade;

  beforeEach(() => {
    clock = new FakeClock(); users = new FakeUsers(); sessions = new FakeSessions(); tokens = new FakeTokens(clock);
    email = new FakeEmail(); sms = new FakeSms(); otps = new FakeOtps(clock); events = new FakeEvents();
    const start = new StartSession(sessions as never, fakeTokens as never, clock);
    const emails = new AuthEmails(tokens as never, email, clock, testConfig);
    signUp = new SignUpUseCase(users as never, emails, start, events as never);
    signIn = new SignInUseCase(users as never, start);
    forgot = new ForgotPasswordUseCase(users as never, tokens as never, emails, clock);
    reset = new ResetPasswordUseCase(users as never, tokens as never, sessions as never, clock);
    verifyEmail = new VerifyEmailUseCase(users as never, tokens as never, clock);
    startPhone = new StartPhoneVerificationUseCase(otps as never, users as never, sms, clock, testConfig);
    confirmPhone = new ConfirmPhoneUseCase(otps as never, users as never, clock, testConfig);
    google = new GoogleSignInUseCase(users as never, start, events as never, clock);
    refresh = new RefreshSessionUseCase(sessions as never, users as never, fakeTokens as never, clock);
    suspended = new SuspendedUsers(users as never);
    facade = new IdentityFacade(users as never, sessions as never, suspended);
  });

  it('sign up: signed in straight away, email unconfirmed, confirmation link sent; password is hashed', async () => {
    const out = await signUp.execute('Amara@Example.com', 'correct horse', {});
    expect(out.user).toMatchObject({ email: 'amara@example.com', emailVerified: false, phoneVerified: false, hasPassword: true, needsTermsConsent: false });
    expect(out.tokens.accessToken).toBe('access-for-user-0');
    expect(users.rows[0]!.passwordHash).toMatch(/^scrypt\$/);
    expect(email.sent[0]).toMatchObject({ to: 'amara@example.com', subject: 'Confirm your email address' });
    expect(email.sent[0]!.text).toContain('https://ready2teach.test/verify-email?token=');
    expect(await codeOf(signUp.execute('amara@example.com', 'another pass', {}))).toBe(ErrorCode.EMAIL_IN_USE);
  });

  it('sign in: right password works; wrong password and unknown email give the same error', async () => {
    await signUp.execute('amara@example.com', 'correct horse', {});
    expect((await signIn.execute('AMARA@example.com', 'correct horse', {})).user.email).toBe('amara@example.com');
    expect(await codeOf(signIn.execute('amara@example.com', 'wrong', {}))).toBe(ErrorCode.INVALID_CREDENTIALS);
    expect(await codeOf(signIn.execute('nobody@example.com', 'x', {}))).toBe(ErrorCode.INVALID_CREDENTIALS);
  });

  it('email confirmation link works once', async () => {
    await signUp.execute('amara@example.com', 'correct horse', {});
    const token = email.lastToken();
    await verifyEmail.execute(token);
    expect(users.rows[0]!.emailVerifiedAt).not.toBeNull();
    expect(await codeOf(verifyEmail.execute(token))).toBe(ErrorCode.TOKEN_INVALID);
  });

  it('forgot password: silent for unknown emails; reset sets the new password and signs out everywhere', async () => {
    await forgot.execute('nobody@example.com');
    expect(email.sent).toHaveLength(0);
    const { tokens: t } = await signUp.execute('amara@example.com', 'old password', {});
    await forgot.execute('amara@example.com');
    await reset.execute(email.lastToken(), 'brand new password');
    expect(await codeOf(signIn.execute('amara@example.com', 'old password', {}))).toBe(ErrorCode.INVALID_CREDENTIALS);
    await signIn.execute('amara@example.com', 'brand new password', {});
    expect(await codeOf(refresh.execute(t.refreshToken))).toBe(ErrorCode.SESSION_INVALID);
    expect(users.rows[0]!.emailVerifiedAt).not.toBeNull(); // the link proved the email
  });

  it('reset links expire after an hour', async () => {
    await signUp.execute('amara@example.com', 'old password', {});
    await forgot.execute('amara@example.com');
    clock.advance(61 * 60);
    expect(await codeOf(reset.execute(email.lastToken(), 'brand new password'))).toBe(ErrorCode.TOKEN_INVALID);
  });

  it('phone: code proves the number; wrong codes lock after 5; another account cannot take a verified number', async () => {
    const a = (await signUp.execute('a@example.com', 'password1', {})).user;
    const b = (await signUp.execute('b@example.com', 'password2', {})).user;
    await startPhone.execute(a.id, PHONE);
    expect(await codeOf(confirmPhone.execute(b.id, PHONE, sms.lastCode()))).toBe(ErrorCode.OTP_EXPIRED); // bound to the account that asked
    for (let i = 0; i < 5; i++) await confirmPhone.execute(a.id, PHONE, '000000').catch(() => undefined);
    expect(await codeOf(confirmPhone.execute(a.id, PHONE, sms.lastCode()))).toBe(ErrorCode.OTP_TOO_MANY_ATTEMPTS);
    clock.advance(61);
    await startPhone.execute(a.id, PHONE);
    expect((await confirmPhone.execute(a.id, PHONE, sms.lastCode())).phoneVerified).toBe(true);
    clock.advance(61);
    expect(await codeOf(startPhone.execute(b.id, PHONE))).toBe(ErrorCode.PHONE_IN_USE);
  });

  it('phone codes: 60s between codes, 5 per hour', async () => {
    const a = (await signUp.execute('a@example.com', 'password1', {})).user;
    await startPhone.execute(a.id, PHONE);
    expect(await codeOf(startPhone.execute(a.id, PHONE))).toBe(ErrorCode.RATE_LIMITED);
    for (let i = 0; i < 4; i++) { clock.advance(61); await startPhone.execute(a.id, PHONE); }
    clock.advance(61);
    expect(await codeOf(startPhone.execute(a.id, PHONE))).toBe(ErrorCode.RATE_LIMITED);
  });

  it('Google: new account (email verified, terms on next screen); links to an existing account only if Google verified the email', async () => {
    const g = await google.execute({ sub: 'g-1', email: 'new@gmail.com', emailVerified: true }, {});
    expect(g).toMatchObject({ isNewUser: true, user: { emailVerified: true, hasGoogle: true, hasPassword: false, needsTermsConsent: true } });
    expect((await google.execute({ sub: 'g-1', email: 'new@gmail.com', emailVerified: true }, {})).isNewUser).toBe(false);

    await signUp.execute('amara@example.com', 'password1', {});
    expect(await codeOf(google.execute({ sub: 'g-2', email: 'amara@example.com', emailVerified: false }, {}))).toBe(ErrorCode.EMAIL_IN_USE);
    const linked = await google.execute({ sub: 'g-2', email: 'amara@example.com', emailVerified: true }, {});
    expect(linked.user).toMatchObject({ email: 'amara@example.com', hasGoogle: true, hasPassword: true, emailVerified: true });
  });

  it('applying/publishing needs a confirmed email AND a verified phone', async () => {
    const a = (await signUp.execute('a@example.com', 'password1', {})).user;
    const err = (await facade.requireVerified(a.id).catch((e: unknown) => e)) as AppError;
    expect(err.code).toBe(ErrorCode.VERIFICATION_REQUIRED);
    expect(err.errors?.map((e) => e.path)).toEqual(['email', 'phone']);
    await verifyEmail.execute(email.lastToken());
    await startPhone.execute(a.id, PHONE);
    await confirmPhone.execute(a.id, PHONE, sms.lastCode());
    await facade.requireVerified(a.id);
  });

  it('alerts only go to a confirmed email', async () => {
    const a = (await signUp.execute('a@example.com', 'password1', {})).user;
    expect((await facade.contacts([a.id])).get(a.id)).toEqual({ phone: null, email: null });
    await verifyEmail.execute(email.lastToken());
    expect((await facade.contacts([a.id])).get(a.id)!.email).toBe('a@example.com');
  });

  it('rotates refresh tokens and blocks suspended accounts', async () => {
    const { tokens: t } = await signUp.execute('a@example.com', 'password1', {});
    const next = await refresh.execute(t.refreshToken);
    expect(next.refreshToken).not.toBe(t.refreshToken);
    expect(await codeOf(refresh.execute(t.refreshToken))).toBe(ErrorCode.SESSION_INVALID);
    users.rows[0]!.status = 'SUSPENDED';
    expect(await codeOf(signIn.execute('a@example.com', 'password1', {}))).toBe(ErrorCode.ACCOUNT_SUSPENDED);
  });

  it('suspending (moderation): signed out everywhere, access tokens refused at once, and reversible', async () => {
    const { user: a, tokens: t } = await signUp.execute('a@example.com', 'password1', {});
    const jwt = { verifyAsync: async (tok: string) => ({ sub: tok, roles: ['TEACHER'] }) };
    const access = new AccessTokenService(jwt as never, suspended);
    expect(await access.verifyAccessToken(a.id)).toEqual({ id: a.id, roles: ['TEACHER'] });
    expect(await facade.suspend([a.id, a.id, 'missing'])).toEqual([a.id]);
    expect(await facade.suspend([a.id])).toEqual([]);
    expect(await access.verifyAccessToken(a.id)).toBeNull();
    expect(await codeOf(refresh.execute(t.refreshToken))).toBe(ErrorCode.SESSION_INVALID);
    expect(await facade.suspendedAmong([a.id, 'other'])).toEqual(new Set([a.id]));
    expect(await facade.suspendedAmong([])).toEqual(new Set());
    expect(await facade.reinstate([a.id])).toEqual([a.id]);
    expect(await facade.reinstate([a.id])).toEqual([]);
    expect(await access.verifyAccessToken(a.id)).not.toBeNull();
    await signIn.execute('a@example.com', 'password1', {});
  });

  it('the suspended list is reloaded from the database (another server may have changed it)', async () => {
    const { user: a } = await signUp.execute('a@example.com', 'password1', {});
    expect(await suspended.has(a.id)).toBe(false);
    users.rows[0]!.status = 'SUSPENDED';
    expect(await suspended.has(a.id)).toBe(false);
    const realNow = Date.now;
    Date.now = () => realNow() + 61_000;
    try { expect(await suspended.has(a.id)).toBe(true); } finally { Date.now = realNow; }
  });

  it('a bad access token is refused', async () => {
    const jwt = { verifyAsync: async () => { throw new Error('bad'); } };
    expect(await new AccessTokenService(jwt as never, suspended).verifyAccessToken('x')).toBeNull();
  });
});
