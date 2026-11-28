import { Injectable } from '@nestjs/common';
import { SchoolsFacade } from '../../schools';
import { ConversationsRepository } from '../infrastructure/conversations.repository';
import { MESSAGING_CONFIG } from '../messaging.config';
import { conversationNotFound } from '../messaging.errors';
import type { ConversationRecord, Side } from '../messaging.types';

/** Which side of a conversation this user is on: its teacher, or a member of its school's team. Others get 404. */
@Injectable()
export class ConversationAccess {
  constructor(private readonly conversations: ConversationsRepository, private readonly schools: SchoolsFacade) {}

  async sideFor(userId: string, parties: { teacherId: string; schoolId: string }): Promise<Side | null> {
    if (parties.teacherId === userId) return 'TEACHER';
    const role = await this.schools.roleOf(userId, parties.schoolId);
    return role && MESSAGING_CONFIG.schoolRoles.includes(role) ? 'SCHOOL' : null;
  }

  async require(userId: string, conversationId: string): Promise<{ c: ConversationRecord; side: Side }> {
    const c = await this.conversations.findById(conversationId);
    const side = c ? await this.sideFor(userId, c) : null;
    if (!c || !side) throw conversationNotFound();
    return { c, side };
  }
}
