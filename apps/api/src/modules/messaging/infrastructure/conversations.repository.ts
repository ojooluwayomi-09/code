import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import type { ConversationRecord, MessageRecord, Side } from '../messaging.types';

const msgSelect = { id: true, senderUserId: true, side: true, body: true, masked: true, removedAt: true, createdAt: true } as const;

@Injectable()
export class ConversationsRepository {
  constructor(private readonly uow: UnitOfWork) {}

  private get db() {
    return this.uow.db;
  }

  /** The application's conversation, created on first use. */
  async openForApplication(d: { applicationId: string; jobId: string; schoolId: string; teacherId: string }): Promise<ConversationRecord> {
    return this.db.conversation.upsert({ where: { applicationId: d.applicationId }, create: d, update: {} }) as Promise<ConversationRecord>;
  }

  findById(id: string): Promise<ConversationRecord | null> {
    return this.db.conversation.findUnique({ where: { id } }) as Promise<ConversationRecord | null>;
  }

  /** Conversations where the user is the teacher, or one of these schools is the other side. Most recent first. */
  listFor(teacherId: string, schoolIds: string[]): Promise<ConversationRecord[]> {
    return this.db.conversation.findMany({
      where: { OR: [{ teacherId }, ...(schoolIds.length ? [{ schoolId: { in: schoolIds } }] : [])], lastMessageAt: { not: null } },
      orderBy: { lastMessageAt: 'desc' },
      take: 100,
    }) as Promise<ConversationRecord[]>;
  }

  async messages(conversationId: string, after: Date | null, limit: number): Promise<MessageRecord[]> {
    if (after) {
      return this.db.message.findMany({ where: { conversationId, createdAt: { gt: after } }, orderBy: { createdAt: 'asc' }, select: msgSelect, take: limit }) as Promise<MessageRecord[]>;
    }
    const latest = await this.db.message.findMany({ where: { conversationId }, orderBy: { createdAt: 'desc' }, select: msgSelect, take: limit });
    return (latest as MessageRecord[]).reverse();
  }

  async lastMessage(conversationId: string): Promise<MessageRecord | null> {
    return this.db.message.findFirst({ where: { conversationId }, orderBy: { createdAt: 'desc' }, select: msgSelect }) as Promise<MessageRecord | null>;
  }

  /** Messages from the other side newer than this side's last read. */
  countUnread(c: ConversationRecord, side: Side): Promise<number> {
    const lastRead = side === 'TEACHER' ? c.teacherLastReadAt : c.schoolLastReadAt;
    return this.db.message.count({ where: { conversationId: c.id, side: side === 'TEACHER' ? 'SCHOOL' : 'TEACHER', ...(lastRead ? { createdAt: { gt: lastRead } } : {}) } });
  }

  async add(conversationId: string, d: { senderUserId: string; side: Side; body: string; masked: boolean }, at: Date): Promise<MessageRecord> {
    const m = await this.db.message.create({ data: { conversationId, ...d, createdAt: at }, select: msgSelect });
    await this.db.conversation.update({
      where: { id: conversationId },
      // Sending counts as reading everything so far on your side.
      data: d.side === 'TEACHER'
        ? { lastMessageAt: at, lastTeacherMessageAt: at, teacherLastReadAt: at }
        : { lastMessageAt: at, lastSchoolMessageAt: at, schoolLastReadAt: at },
    });
    return m as MessageRecord;
  }

  async markRead(conversationId: string, side: Side, at: Date): Promise<void> {
    await this.db.conversation.update({ where: { id: conversationId }, data: side === 'TEACHER' ? { teacherLastReadAt: at } : { schoolLastReadAt: at } });
  }

  /** Conversations with a message between `from` and `to` (candidates for an unread reminder). */
  recentlyActive(from: Date, to: Date): Promise<ConversationRecord[]> {
    return this.db.conversation.findMany({ where: { lastMessageAt: { gte: from, lte: to } }, take: 500 }) as Promise<ConversationRecord[]>;
  }

  async markReminded(conversationId: string, side: Side, at: Date): Promise<void> {
    await this.db.conversation.update({ where: { id: conversationId }, data: side === 'TEACHER' ? { teacherRemindedAt: at } : { schoolRemindedAt: at } });
  }

  /** One message and the conversation it belongs to. */
  async findMessage(messageId: string): Promise<{ message: MessageRecord; conversation: ConversationRecord } | null> {
    const m = await this.db.message.findUnique({ where: { id: messageId }, select: { ...msgSelect, conversation: true } });
    if (!m) return null;
    const { conversation, ...message } = m;
    return { message: message as MessageRecord, conversation: conversation as ConversationRecord };
  }

  /** Moderation: remove a message (a date) or bring it back (null). False if no such message. */
  async setRemoved(messageId: string, at: Date | null): Promise<boolean> {
    return (await this.db.message.updateMany({ where: { id: messageId }, data: { removedAt: at } })).count > 0;
  }
}
