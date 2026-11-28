import { Injectable } from '@nestjs/common';
import { CURRENT_TERMS_VERSION, type Role, type SessionUser } from '@r2t/contracts';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { notFound } from '../../../core/http/app-error';
import { toSessionUser } from '../identity.mapper';
import { UsersRepository } from '../infrastructure/users.repository';

@Injectable()
export class GetMeUseCase {
  constructor(private readonly users: UsersRepository) {}

  async execute(userId: string): Promise<SessionUser> {
    const user = await this.users.findById(userId);
    if (!user) throw notFound('Account not found');
    return toSessionUser(user);
  }
}

@Injectable()
export class AcceptTermsUseCase {
  constructor(private readonly users: UsersRepository) {}

  async execute(userId: string): Promise<SessionUser> {
    await this.users.recordConsent(userId, CURRENT_TERMS_VERSION);
    const user = await this.users.findById(userId);
    if (!user) throw notFound('Account not found');
    return toSessionUser(user);
  }
}

/** Self-selected roles during onboarding. ADMIN can never be self-assigned (enforced by the contract schema). */
@Injectable()
export class ChooseRolesUseCase {
  constructor(private readonly users: UsersRepository, private readonly events: EventBus) {}

  async execute(userId: string, roles: Role[]): Promise<SessionUser> {
    const current = await this.users.findById(userId);
    if (!current) throw notFound('Account not found');
    const keepAdmin = current.roles.includes('ADMIN') ? (['ADMIN'] as Role[]) : [];
    const next = [...new Set([...roles, ...keepAdmin])];
    const user = await this.users.setRoles(userId, next);
    await this.events.publish(createEvent('identity.user_roles_changed', { userId, roles: next }));
    return toSessionUser(user);
  }
}
