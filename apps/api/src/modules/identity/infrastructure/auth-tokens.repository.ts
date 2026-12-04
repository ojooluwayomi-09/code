import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service';
import type { AuthTokenPurpose } from '../identity.types';

@Injectable()
export class AuthTokensRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, purpose: AuthTokenPurpose, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.authToken.create({ data: { userId, purpose, tokenHash, expiresAt } });
  }

  /** Marks the token used and returns its user, only if it exists, matches the purpose, is unused and unexpired. */
  async consume(tokenHash: string, purpose: AuthTokenPurpose, now: Date): Promise<string | null> {
    const t = await this.prisma.authToken.findUnique({ where: { tokenHash } });
    if (!t || t.purpose !== purpose || t.usedAt || t.expiresAt <= now) return null;
    const { count } = await this.prisma.authToken.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: now } });
    return count === 1 ? t.userId : null;
  }

  countSince(userId: string, purpose: AuthTokenPurpose, since: Date): Promise<number> {
    return this.prisma.authToken.count({ where: { userId, purpose, createdAt: { gte: since } } });
  }

  /** Housekeeping: email-confirmation and reset links that expired before `before`. */
  async deleteExpiredBefore(before: Date): Promise<number> {
    return (await this.prisma.authToken.deleteMany({ where: { expiresAt: { lt: before } } })).count;
  }
}
