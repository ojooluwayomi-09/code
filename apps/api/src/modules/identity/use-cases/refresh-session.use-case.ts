import { Injectable } from '@nestjs/common';
import { Clock } from '../../../core/time/clock';
import { accountSuspended, sessionInvalid } from '../identity.errors';
import { IDENTITY_CONFIG } from '../identity.config';
import type { IssuedTokens } from '../identity.types';
import { AccessTokenService } from '../infrastructure/access-token.service';
import { generateRefreshToken, hashToken } from '../infrastructure/secrets';
import { SessionsRepository } from '../infrastructure/sessions.repository';
import { UsersRepository } from '../infrastructure/users.repository';

/** Swap a refresh token for a new pair. The old refresh token stops working (rotation). */
@Injectable()
export class RefreshSessionUseCase {
  constructor(
    private readonly sessions: SessionsRepository,
    private readonly users: UsersRepository,
    private readonly tokens: AccessTokenService,
    private readonly clock: Clock,
  ) {}

  async execute(refreshToken: string | undefined): Promise<IssuedTokens> {
    if (!refreshToken) throw sessionInvalid();
    const now = this.clock.now();
    const session = await this.sessions.findActiveByTokenHash(hashToken(refreshToken), now);
    if (!session) throw sessionInvalid();

    const user = await this.users.findById(session.userId);
    if (!user) throw sessionInvalid();
    if (user.status !== 'ACTIVE') throw accountSuspended();

    const next = generateRefreshToken();
    await this.sessions.rotate(session.id, hashToken(next), new Date(now.getTime() + IDENTITY_CONFIG.refreshTokenTtlDays * 86_400_000));
    return { refreshToken: next, accessToken: await this.tokens.sign(user) };
  }
}
