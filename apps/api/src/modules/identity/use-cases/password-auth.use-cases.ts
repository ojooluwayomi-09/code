import { Injectable } from '@nestjs/common';
import { CURRENT_TERMS_VERSION, type SessionUser } from '@r2t/contracts';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock } from '../../../core/time/clock';
import { accountSuspended, emailInUse, invalidCredentials, otpRateLimited, tokenInvalid } from '../identity.errors';
import { toSessionUser } from '../identity.mapper';
import type { IssuedTokens } from '../identity.types';
import { AuthTokensRepository } from '../infrastructure/auth-tokens.repository';
import { hashPassword, hashToken, verifyPassword } from '../infrastructure/secrets';
import { SessionsRepository } from '../infrastructure/sessions.repository';
import { UsersRepository } from '../infrastructure/users.repository';
import { AuthEmails } from './auth-emails';
import { StartSession } from './start-session';

export interface Meta { userAgent?: string; ip?: string }
export interface AuthOutput { user: SessionUser; isNewUser: boolean; tokens: IssuedTokens }

/** Same cost as a real check, so response time doesn't reveal whether an email is registered. */
const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86);

/** New account with email + password. Signed in straight away; the email is confirmed by link. */
@Injectable()
export class SignUpUseCase {
  constructor(private readonly users: UsersRepository, private readonly emails: AuthEmails, private readonly start: StartSession, private readonly events: EventBus) {}

  async execute(email: string, password: string, meta: Meta): Promise<AuthOutput> {
    const user = await this.users.create({ email, passwordHash: await hashPassword(password), termsVersion: CURRENT_TERMS_VERSION });
    if (!user) throw emailInUse();
    await this.events.publish(createEvent('identity.user_registered', { userId: user.id, email: user.email!, method: 'PASSWORD' }));
    await this.emails.sendVerification(user.id, user.email!);
    return { user: toSessionUser(user), isNewUser: true, tokens: await this.start.forUser(user, meta) };
  }
}

@Injectable()
export class SignInUseCase {
  constructor(private readonly users: UsersRepository, private readonly start: StartSession) {}

  async execute(email: string, password: string, meta: Meta): Promise<AuthOutput> {
    const user = await this.users.findByEmail(email);
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.passwordHash || !ok) throw invalidCredentials();
    if (user.status !== 'ACTIVE') throw accountSuspended();
    return { user: toSessionUser(user), isNewUser: false, tokens: await this.start.forUser(user, meta) };
  }
}

/** Always "ok" so it can't be used to find out who has an account. */
@Injectable()
export class ForgotPasswordUseCase {
  constructor(private readonly users: UsersRepository, private readonly tokens: AuthTokensRepository, private readonly emails: AuthEmails, private readonly clock: Clock) {}

  async execute(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user || user.status !== 'ACTIVE' || !user.email) return;
    const recent = await this.tokens.countSince(user.id, 'RESET_PASSWORD', new Date(this.clock.now().getTime() - 3_600_000));
    if (recent >= 5) return;
    await this.emails.sendPasswordReset(user.id, user.email);
  }
}

/** New password from the emailed link. Proves control of the email, and signs out every device. */
@Injectable()
export class ResetPasswordUseCase {
  constructor(private readonly users: UsersRepository, private readonly tokens: AuthTokensRepository, private readonly sessions: SessionsRepository, private readonly clock: Clock) {}

  async execute(token: string, password: string): Promise<void> {
    const now = this.clock.now();
    const userId = await this.tokens.consume(hashToken(token), 'RESET_PASSWORD', now);
    if (!userId) throw tokenInvalid();
    await this.users.setPassword(userId, await hashPassword(password));
    const user = await this.users.findById(userId);
    if (user && !user.emailVerifiedAt) await this.users.markEmailVerified(userId, now);
    await this.sessions.revokeAllForUser(userId);
  }
}

@Injectable()
export class VerifyEmailUseCase {
  constructor(private readonly users: UsersRepository, private readonly tokens: AuthTokensRepository, private readonly clock: Clock) {}

  async execute(token: string): Promise<void> {
    const now = this.clock.now();
    const userId = await this.tokens.consume(hashToken(token), 'VERIFY_EMAIL', now);
    if (!userId) throw tokenInvalid();
    await this.users.markEmailVerified(userId, now);
  }
}

@Injectable()
export class ResendEmailVerificationUseCase {
  constructor(private readonly users: UsersRepository, private readonly tokens: AuthTokensRepository, private readonly emails: AuthEmails, private readonly clock: Clock) {}

  async execute(userId: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user?.email || user.emailVerifiedAt) return;
    if ((await this.tokens.countSince(userId, 'VERIFY_EMAIL', new Date(this.clock.now().getTime() - 3_600_000))) >= 5) throw otpRateLimited(3600);
    await this.emails.sendVerification(userId, user.email);
  }
}
