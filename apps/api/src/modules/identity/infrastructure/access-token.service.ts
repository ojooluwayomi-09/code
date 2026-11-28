import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '@r2t/contracts';
import type { AuthUser, SessionVerifier } from '../../../core/security/auth-user';
import { IDENTITY_CONFIG } from '../identity.config';
import { SuspendedUsers } from './suspended-users';

interface AccessClaims {
  sub: string;
  roles: Role[];
}

/** Short-lived signed access tokens. Implements core's SessionVerifier port. */
@Injectable()
export class AccessTokenService implements SessionVerifier {
  constructor(private readonly jwt: JwtService, private readonly suspended: SuspendedUsers) {}

  sign(user: { id: string; roles: Role[] }): Promise<string> {
    const claims: AccessClaims = { sub: user.id, roles: user.roles };
    return this.jwt.signAsync(claims, { expiresIn: IDENTITY_CONFIG.accessTokenTtlSeconds });
  }

  async verifyAccessToken(token: string): Promise<AuthUser | null> {
    try {
      const claims = await this.jwt.verifyAsync<AccessClaims>(token);
      // A suspension takes effect at once, not when the 15-minute token runs out.
      if (await this.suspended.has(claims.sub)) return null;
      return { id: claims.sub, roles: claims.roles };
    } catch {
      return null;
    }
  }
}
