import type { Role } from '@r2t/contracts';
import type { AuthTokenPurpose, OtpChallengeRecord, SessionRecord, UserRecord } from '../identity.types';

export class FakeClock {
  constructor(public current = new Date('2026-11-14T09:00:00Z')) {}
  now(): Date { return new Date(this.current); }
  advance(seconds: number): void { this.current = new Date(this.current.getTime() + seconds * 1000); }
}

export class FakeOtps {
  rows: (OtpChallengeRecord & { consumedAt: Date | null })[] = [];
  constructor(private readonly clock: FakeClock) {}
  async countSince(phone: string, since: Date) { return this.rows.filter((r) => r.phone === phone && r.createdAt >= since).length; }
  async latest(phone: string) { return [...this.rows].reverse().find((r) => r.phone === phone) ?? null; }
  async latestActive(phone: string, userId: string, now: Date) {
    return [...this.rows].reverse().find((r) => r.phone === phone && r.userId === userId && !r.consumedAt && r.expiresAt > now) ?? null;
  }
  async create(phone: string, userId: string, codeHash: string, expiresAt: Date) {
    this.rows.push({ id: `otp-${this.rows.length}`, phone, userId, codeHash, expiresAt, attempts: 0, createdAt: this.clock.now(), consumedAt: null });
  }
  async incrementAttempts(id: string) { this.rows.find((r) => r.id === id)!.attempts++; }
  async consume(id: string) { this.rows.find((r) => r.id === id)!.consumedAt = this.clock.now(); }
}

export class FakeUsers {
  rows: UserRecord[] = [];
  private find(p: (u: UserRecord) => boolean) { return this.rows.find(p) ?? null; }
  async findById(id: string) { return this.find((u) => u.id === id); }
  async findByEmail(e: string) { return this.find((u) => u.email === e.toLowerCase()); }
  async findByPhone(p: string) { return this.find((u) => u.phone === p); }
  async findByGoogleSub(s: string) { return this.find((u) => u.googleSub === s); }
  async findContacts(ids: string[]) { return this.rows.filter((u) => ids.includes(u.id)); }
  async create(d: { email: string; passwordHash?: string; googleSub?: string; emailVerifiedAt?: Date; termsVersion?: string }) {
    if (this.rows.some((u) => u.email === d.email.toLowerCase() || (d.googleSub && u.googleSub === d.googleSub))) return null;
    const u: UserRecord = {
      id: `user-${this.rows.length}`, email: d.email.toLowerCase(), emailVerifiedAt: d.emailVerifiedAt ?? null, passwordHash: d.passwordHash ?? null,
      googleSub: d.googleSub ?? null, phone: null, phoneVerifiedAt: null, roles: [], status: 'ACTIVE', createdAt: new Date(), latestTermsVersion: d.termsVersion ?? null,
    };
    this.rows.push(u);
    return u;
  }
  private patch(id: string, p: Partial<UserRecord>) { const u = this.rows.find((x) => x.id === id)!; Object.assign(u, p); return u; }
  async setPassword(id: string, passwordHash: string) { return this.patch(id, { passwordHash }); }
  async markEmailVerified(id: string, at: Date) { return this.patch(id, { emailVerifiedAt: at }); }
  async linkGoogle(id: string, googleSub: string, at: Date) { return this.patch(id, { googleSub, emailVerifiedAt: at }); }
  async setRoles(id: string, roles: Role[]) { return this.patch(id, { roles }); }
  async setVerifiedPhone(id: string, phone: string, at: Date) {
    if (this.rows.some((u) => u.phone === phone && u.id !== id)) return null;
    return this.patch(id, { phone, phoneVerifiedAt: at });
  }
  async recordConsent(userId: string, v: string) { this.patch(userId, { latestTermsVersion: v }); }
  async setStatus(id: string, status: 'ACTIVE' | 'SUSPENDED') {
    const u = this.rows.find((x) => x.id === id && x.status === (status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'));
    if (!u) return false;
    u.status = status;
    return true;
  }
  async suspendedIds() { return this.rows.filter((u) => u.status === 'SUSPENDED').map((u) => u.id); }
  async statuses(ids: string[]) { return this.rows.filter((u) => ids.includes(u.id)).map((u) => ({ id: u.id, status: u.status })); }
}

export class FakeTokens {
  rows: { userId: string; purpose: AuthTokenPurpose; tokenHash: string; expiresAt: Date; usedAt: Date | null; createdAt: Date }[] = [];
  constructor(private readonly clock: FakeClock) {}
  async create(userId: string, purpose: AuthTokenPurpose, tokenHash: string, expiresAt: Date) {
    this.rows.push({ userId, purpose, tokenHash, expiresAt, usedAt: null, createdAt: this.clock.now() });
  }
  async consume(tokenHash: string, purpose: AuthTokenPurpose, now: Date) {
    const t = this.rows.find((r) => r.tokenHash === tokenHash);
    if (!t || t.purpose !== purpose || t.usedAt || t.expiresAt <= now) return null;
    t.usedAt = now;
    return t.userId;
  }
  async countSince(userId: string, purpose: AuthTokenPurpose, since: Date) { return this.rows.filter((r) => r.userId === userId && r.purpose === purpose && r.createdAt >= since).length; }
}

export class FakeSessions {
  rows: (SessionRecord & { refreshTokenHash: string })[] = [];
  async create(i: { userId: string; refreshTokenHash: string; expiresAt: Date }) {
    this.rows.push({ id: `s-${this.rows.length}`, revokedAt: null, ...i });
  }
  async findActiveByTokenHash(h: string, now: Date) { return this.rows.find((s) => s.refreshTokenHash === h && !s.revokedAt && s.expiresAt > now) ?? null; }
  async rotate(id: string, h: string, expiresAt: Date) { Object.assign(this.rows.find((s) => s.id === id)!, { refreshTokenHash: h, expiresAt }); }
  async revokeByTokenHash(h: string) { const s = this.rows.find((x) => x.refreshTokenHash === h); if (s) s.revokedAt = new Date(); }
  async revokeAllForUser(userId: string) { for (const s of this.rows) if (s.userId === userId) s.revokedAt = new Date(); }
}

export class FakeSms {
  sent: { to: string; message: string }[] = [];
  async send(to: string, message: string) { this.sent.push({ to, message }); return { providerRef: 'fake' }; }
  lastCode(): string { return /(\d{6})/.exec(this.sent.at(-1)!.message)![1]!; }
}

/** Captures account emails; `lastToken()` pulls the token from the most recent link. */
export class FakeEmail {
  sent: { to: string; subject: string; text: string }[] = [];
  async send(m: { to: string; subject: string; text: string }) { this.sent.push(m); return { providerRef: 'fake' }; }
  lastToken(): string { return /token=([A-Za-z0-9_-]+)/.exec(this.sent.at(-1)!.text)![1]!; }
}

export class FakeEvents {
  published: { name: string }[] = [];
  async publish(e: { name: string }) { this.published.push(e); }
}

export const fakeTokens = { sign: async (u: { id: string }) => `access-for-${u.id}`, verifyAccessToken: async () => null };
export const testConfig = { OTP_HASH_SECRET: 'x'.repeat(32), WEB_ORIGIN: 'https://ready2teach.test' } as never;
