import { Injectable } from '@nestjs/common';
import type { Role } from '@r2t/contracts';
import { PrismaService } from '../../../core/database/prisma.service';
import type { UserRecord } from '../identity.types';

const withLatestTerms = {
  consents: { where: { type: 'TERMS_AND_PRIVACY' as const }, orderBy: { grantedAt: 'desc' as const }, take: 1 },
};

type Row = Omit<UserRecord, 'latestTermsVersion'> & { consents: { version: string }[] };
const toRecord = ({ consents, ...r }: Row & Record<string, unknown>): UserRecord => ({
  id: r.id, email: r.email, emailVerifiedAt: r.emailVerifiedAt, passwordHash: r.passwordHash, googleSub: r.googleSub,
  phone: r.phone, phoneVerifiedAt: r.phoneVerifiedAt, roles: r.roles, status: r.status, createdAt: r.createdAt,
  latestTermsVersion: consents[0]?.version ?? null,
});

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  private async one(where: { id?: string; email?: string; phone?: string; googleSub?: string }): Promise<UserRecord | null> {
    const row = await this.prisma.user.findUnique({ where: where as never, include: withLatestTerms });
    return row ? toRecord(row as never) : null;
  }

  findById = (id: string) => this.one({ id });
  findByEmail = (email: string) => this.one({ email: email.toLowerCase() });
  findByPhone = (phone: string) => this.one({ phone });
  findByGoogleSub = (googleSub: string) => this.one({ googleSub });

  async findContacts(ids: string[]): Promise<Pick<UserRecord, 'id' | 'phone' | 'email' | 'emailVerifiedAt' | 'status'>[]> {
    if (ids.length === 0) return [];
    return this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, phone: true, email: true, emailVerifiedAt: true, status: true } });
  }

  /** New account plus its first consent record, atomically. Returns null if the email (or Google account) is taken. */
  async create(d: { email: string; passwordHash?: string; googleSub?: string; emailVerifiedAt?: Date; termsVersion?: string }): Promise<UserRecord | null> {
    try {
      const row = await this.prisma.user.create({
        data: {
          email: d.email.toLowerCase(), passwordHash: d.passwordHash ?? null, googleSub: d.googleSub ?? null, emailVerifiedAt: d.emailVerifiedAt ?? null,
          ...(d.termsVersion ? { consents: { create: { type: 'TERMS_AND_PRIVACY', version: d.termsVersion } } } : {}),
        },
        include: withLatestTerms,
      });
      return toRecord(row as never);
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return null;
      throw err;
    }
  }

  private async update(id: string, data: Record<string, unknown>): Promise<UserRecord> {
    return toRecord((await this.prisma.user.update({ where: { id }, data, include: withLatestTerms })) as never);
  }

  setPassword = (id: string, passwordHash: string) => this.update(id, { passwordHash });
  markEmailVerified = (id: string, at: Date) => this.update(id, { emailVerifiedAt: at });
  linkGoogle = (id: string, googleSub: string, at: Date, verifyEmail: boolean) => this.update(id, { googleSub, ...(verifyEmail ? { emailVerifiedAt: at } : {}) });
  setRoles = (id: string, roles: Role[]) => this.update(id, { roles });

  /** Suspend or reinstate (moderation). Deleted accounts are left alone. Returns false if nothing changed. */
  async setStatus(id: string, status: 'ACTIVE' | 'SUSPENDED'): Promise<boolean> {
    const r = await this.prisma.user.updateMany({ where: { id, status: status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }, data: { status } });
    return r.count > 0;
  }

  async suspendedIds(): Promise<string[]> {
    return (await this.prisma.user.findMany({ where: { status: 'SUSPENDED' }, select: { id: true } })).map((u) => u.id);
  }

  async statuses(ids: string[]): Promise<{ id: string; status: UserRecord['status'] }[]> {
    return this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, status: true } });
  }

  /** Saves a newly verified phone. Returns null if another account already has it. */
  async setVerifiedPhone(id: string, phone: string, at: Date): Promise<UserRecord | null> {
    try {
      return await this.update(id, { phone, phoneVerifiedAt: at });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return null;
      throw err;
    }
  }

  async recordConsent(userId: string, termsVersion: string): Promise<void> {
    await this.prisma.consentRecord.create({ data: { userId, type: 'TERMS_AND_PRIVACY', version: termsVersion } });
  }
}
