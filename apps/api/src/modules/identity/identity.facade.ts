import { Injectable } from '@nestjs/common';
import { normalizeNigerianPhone, type Role } from '@r2t/contracts';
import { verificationRequired } from './identity.errors';
import { SessionsRepository } from './infrastructure/sessions.repository';
import { SuspendedUsers } from './infrastructure/suspended-users';
import { UsersRepository } from './infrastructure/users.repository';

/** What other modules may ask identity. Returns plain data, never Prisma objects. */
export interface UserSummary {
  id: string;
  /** Verified phone, or null. */
  phone: string | null;
  roles: Role[];
  isActive: boolean;
}

@Injectable()
export class IdentityFacade {
  constructor(private readonly users: UsersRepository, private readonly sessions: SessionsRepository, private readonly suspendedUsers: SuspendedUsers) {}

  /**
   * Suspend accounts (moderation): signed out everywhere and blocked from signing in, from the next request.
   * Returns the IDs that were actually suspended (already-suspended or deleted accounts are skipped).
   */
  async suspend(userIds: readonly string[]): Promise<string[]> {
    const done: string[] = [];
    for (const id of new Set(userIds)) {
      if (!(await this.users.setStatus(id, 'SUSPENDED'))) continue;
      this.suspendedUsers.add(id);
      await this.sessions.revokeAllForUser(id);
      done.push(id);
    }
    return done;
  }

  /** Lift a suspension. They sign in again as normal. Returns the IDs that were reinstated. */
  async reinstate(userIds: readonly string[]): Promise<string[]> {
    const done: string[] = [];
    for (const id of new Set(userIds)) {
      if (!(await this.users.setStatus(id, 'ACTIVE'))) continue;
      this.suspendedUsers.remove(id);
      done.push(id);
    }
    return done;
  }

  /** Which of these accounts are currently suspended. */
  async suspendedAmong(userIds: readonly string[]): Promise<Set<string>> {
    if (!userIds.length) return new Set();
    return new Set((await this.users.statuses([...new Set(userIds)])).filter((u) => u.status === 'SUSPENDED').map((u) => u.id));
  }

  /**
   * Make an existing account an admin (used by the `admin:grant` command, never by an HTTP route).
   * Accepts the account's email or its verified phone. Returns false if no such account.
   */
  async grantAdmin(emailOrPhone: string): Promise<boolean> {
    const user = emailOrPhone.includes('@')
      ? await this.users.findByEmail(emailOrPhone.trim())
      : await (async () => { const p = normalizeNigerianPhone(emailOrPhone); return p ? this.users.findByPhone(p) : null; })();
    if (!user) return false;
    if (!user.roles.includes('ADMIN')) await this.users.setRoles(user.id, [...user.roles, 'ADMIN']);
    return true;
  }

  /**
   * Gate for actions that put people in touch (decision 17): applying for a job, publishing a job.
   * Throws VERIFICATION_REQUIRED listing what's missing (confirmed email, verified phone).
   */
  async requireVerified(userId: string): Promise<void> {
    const u = await this.users.findById(userId);
    const missing: ('email' | 'phone')[] = [];
    if (!u?.emailVerifiedAt) missing.push('email');
    if (!u?.phoneVerifiedAt) missing.push('phone');
    if (missing.length) throw verificationRequired(missing);
  }

  /** Verified contact details for active users, keyed by ID, for alerts. Unconfirmed emails are left out. */
  async contacts(userIds: readonly string[]): Promise<Map<string, { phone: string | null; email: string | null }>> {
    const rows = await this.users.findContacts([...new Set(userIds)]);
    return new Map(rows.filter((r) => r.status === 'ACTIVE').map((r) => [r.id, { phone: r.phone, email: r.emailVerifiedAt ? r.email : null }]));
  }

  async getUserSummary(userId: string): Promise<UserSummary | null> {
    const u = await this.users.findById(userId);
    return u ? { id: u.id, phone: u.phone, roles: u.roles, isActive: u.status === 'ACTIVE' } : null;
  }
}
