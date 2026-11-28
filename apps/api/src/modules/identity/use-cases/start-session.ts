import { Injectable } from '@nestjs/common';
import { Clock } from '../../../core/time/clock';
import { IDENTITY_CONFIG } from '../identity.config';
import type { IssuedTokens, UserRecord } from '../identity.types';
import { AccessTokenService } from '../infrastructure/access-token.service';
import { generateRefreshToken, hashToken } from '../infrastructure/secrets';
import { SessionsRepository } from '../infrastructure/sessions.repository';

/** Shared by verify-otp: creates a refresh session and an access token. */
@Injectable()
export class StartSession {
  constructor(
    private readonly sessions: SessionsRepository,
    private readonly tokens: AccessTokenService,
    private readonly clock: Clock,
  ) {}

  async forUser(user: UserRecord, meta: { userAgent?: string; ip?: string }): Promise<IssuedTokens> {
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(this.clock.now().getTime() + IDENTITY_CONFIG.refreshTokenTtlDays * 86_400_000);
    await this.sessions.create({ userId: user.id, refreshTokenHash: hashToken(refreshToken), expiresAt, ...meta });
    return { refreshToken, accessToken: await this.tokens.sign(user) };
  }
}
