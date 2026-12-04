import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service';
import type { OtpChallengeRecord } from '../identity.types';

@Injectable()
export class OtpRepository {
  constructor(private readonly prisma: PrismaService) {}

  countSince(phone: string, since: Date): Promise<number> {
    return this.prisma.otpChallenge.count({ where: { phone, createdAt: { gte: since } } });
  }

  latest(phone: string): Promise<OtpChallengeRecord | null> {
    return this.prisma.otpChallenge.findFirst({ where: { phone }, orderBy: { createdAt: 'desc' } });
  }

  /** The newest unused, unexpired code for this phone, requested by this account. */
  latestActive(phone: string, userId: string, now: Date): Promise<OtpChallengeRecord | null> {
    return this.prisma.otpChallenge.findFirst({
      where: { phone, userId, consumedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(phone: string, userId: string, codeHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.otpChallenge.create({ data: { phone, userId, codeHash, expiresAt } });
  }

  async incrementAttempts(id: string): Promise<void> {
    await this.prisma.otpChallenge.update({ where: { id }, data: { attempts: { increment: 1 } } });
  }

  async consume(id: string): Promise<void> {
    await this.prisma.otpChallenge.update({ where: { id }, data: { consumedAt: new Date() } });
  }

  /** Housekeeping: phone codes older than `before` (all long expired; rate limits only look back an hour). */
  async deleteCreatedBefore(before: Date): Promise<number> {
    return (await this.prisma.otpChallenge.deleteMany({ where: { createdAt: { lt: before } } })).count;
  }
}
