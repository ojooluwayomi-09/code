import { Injectable } from '@nestjs/common';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock } from '../../../core/time/clock';
import { accountSuspended, emailInUse } from '../identity.errors';
import { toSessionUser } from '../identity.mapper';
import { UsersRepository } from '../infrastructure/users.repository';
import type { AuthOutput, Meta } from './password-auth.use-cases';
import { StartSession } from './start-session';

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
}

/**
 * Sign in (or up) with a Google account.
 * 1. Known Google account → sign in.
 * 2. Same email as an existing account → link Google to it, but only if Google says the email is verified.
 * 3. Otherwise → new account (email already verified by Google). Terms are accepted on the next screen.
 */
@Injectable()
export class GoogleSignInUseCase {
  constructor(private readonly users: UsersRepository, private readonly start: StartSession, private readonly events: EventBus, private readonly clock: Clock) {}

  async execute(p: GoogleProfile, meta: Meta): Promise<AuthOutput> {
    let user = await this.users.findByGoogleSub(p.sub);
    let isNewUser = false;
    if (!user) {
      const byEmail = await this.users.findByEmail(p.email);
      if (byEmail) {
        if (!p.emailVerified) throw emailInUse(); // never link on an unverified Google email
        user = await this.users.linkGoogle(byEmail.id, p.sub, this.clock.now(), true);
      } else {
        user = await this.users.create({ email: p.email, googleSub: p.sub, emailVerifiedAt: p.emailVerified ? this.clock.now() : undefined });
        if (!user) throw emailInUse();
        isNewUser = true;
        await this.events.publish(createEvent('identity.user_registered', { userId: user.id, email: user.email!, method: 'GOOGLE' }));
      }
    }
    if (user.status !== 'ACTIVE') throw accountSuspended();
    return { user: toSessionUser(user), isNewUser, tokens: await this.start.forUser(user, meta) };
  }
}
