import { Injectable } from '@nestjs/common';
import { ConversationsRepository } from './infrastructure/conversations.repository';
import type { Side } from './messaging.types';
import { ConversationAccess } from './use-cases/access';

/** A message as the moderation module sees it when someone reports it. */
export interface ReportableMessage {
  id: string;
  body: string;
  senderUserId: string;
  /** Which side sent it. */
  side: Side;
  schoolId: string;
  teacherId: string;
}

/** What other modules (moderation) may ask about messages. */
@Injectable()
export class MessagingFacade {
  constructor(private readonly conversations: ConversationsRepository, private readonly access: ConversationAccess) {}

  /**
   * A message the user can see, i.e. they're the teacher or on the school team of its conversation.
   * Null if it doesn't exist or they're not part of it (so message IDs can't be probed).
   */
  async messageForReport(messageId: string, userId: string): Promise<(ReportableMessage & { viewerSide: Side }) | null> {
    const found = await this.conversations.findMessage(messageId);
    if (!found) return null;
    const { message: m, conversation: c } = found;
    const viewerSide = await this.access.sideFor(userId, c);
    if (!viewerSide) return null;
    return { id: m.id, body: m.body, senderUserId: m.senderUserId, side: m.side, schoolId: c.schoolId, teacherId: c.teacherId, viewerSide };
  }

  // ---- Moderation ----

  /** Remove a message (both sides then see a "removed" note), or bring it back. */
  setRemoved(messageId: string, removed: boolean, at: Date): Promise<boolean> {
    return this.conversations.setRemoved(messageId, removed ? at : null);
  }

  async isRemoved(messageId: string): Promise<boolean> {
    return Boolean((await this.conversations.findMessage(messageId))?.message.removedAt);
  }
}
