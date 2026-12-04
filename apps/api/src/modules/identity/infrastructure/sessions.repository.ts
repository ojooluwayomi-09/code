import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service';
import type { SessionRecord } from '../identity.types';

@Injectable()
export class SessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: { userId: string; refreshTokenHash: string; expiresAt: Date; userAgent?: string; ip?: string }): Promise<void> {
    await this.prisma.session.create({ data: input });
  }

  findActiveByTokenHash(refreshTokenHash: string, now: Date): Promise<SessionRecord | null> {
    return this.prisma.session.findFirst({ where: { refreshTokenHash, revokedAt: null, expiresAt: { gt: now } } });
  }

  async rotate(id: string, newHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.session.update({ where: { id }, data: { refreshTokenHash: newHash, expiresAt, lastUsedAt: new Date() } });
  }

  /** Signs the user out everywhere (after a password reset). */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async revokeByTokenHash(refreshTokenHash: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { refreshTokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Housekeeping: sessions that expired or were signed out before `before`. */
  async deleteEndedBefore(before: Date): Promise<number> {
    return (await this.prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lt: before } }, { revokedAt: { lt: before } }] } })).count;
  }
}
