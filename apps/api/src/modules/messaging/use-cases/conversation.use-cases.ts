import { Injectable } from '@nestjs/common';
import { MESSAGE_REMOVED_TEXT, type Conversation, type ConversationSummary, type Message } from '@r2t/contracts';
import { canSendMessages, maskContacts, shouldMaskContacts } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import { Clock } from '../../../core/time/clock';
import { ApplicationsFacade } from '../../applications';
import { JobsFacade } from '../../jobs';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { ConversationsRepository } from '../infrastructure/conversations.repository';
import { MESSAGING_CONFIG } from '../messaging.config';
import { conversationClosed, conversationNotFound } from '../messaging.errors';
import type { ConversationRecord, MessageRecord, Side } from '../messaging.types';
import { ConversationAccess } from './access';

const shownBody = (m: MessageRecord) => (m.removedAt ? MESSAGE_REMOVED_TEXT : m.body);

const toMessage = (m: MessageRecord, side: Side): Message => ({
  id: m.id, body: shownBody(m), at: m.createdAt.toISOString(), fromMe: m.side === side, side: m.side, masked: m.masked, removed: Boolean(m.removedAt),
});

/** Names and job titles for conversations, from other modules' facades. */
@Injectable()
export class ConversationLabels {
  constructor(private readonly jobs: JobsFacade, private readonly schools: SchoolsFacade, private readonly teachers: TeachersFacade) {}

  async for(cs: ConversationRecord[]) {
    const [jobs, schools, teachers] = await Promise.all([
      this.jobs.summaries(cs.map((c) => c.jobId)),
      this.schools.publicSummaries(cs.map((c) => c.schoolId)),
      this.teachers.candidateCards(cs.map((c) => c.teacherId)),
    ]);
    return (c: ConversationRecord, side: Side) => ({
      job: { title: jobs.get(c.jobId)?.title ?? 'Job', slug: jobs.get(c.jobId)?.slug ?? '' },
      counterpart: side === 'TEACHER'
        ? { name: schools.get(c.schoolId)?.name ?? 'School', photoUrl: null }
        : { name: teachers.get(c.teacherId)?.fullName ?? 'Teacher', photoUrl: teachers.get(c.teacherId)?.photoUrl ?? null },
    });
  }
}

/** Open (or create) the conversation for an application. The teacher or the school team may. */
@Injectable()
export class OpenConversationUseCase {
  constructor(private readonly applications: ApplicationsFacade, private readonly access: ConversationAccess, private readonly conversations: ConversationsRepository) {}

  async execute(userId: string, applicationId: string): Promise<{ id: string }> {
    const app = await this.applications.parties(applicationId);
    if (!app || !(await this.access.sideFor(userId, app))) throw conversationNotFound();
    const c = await this.conversations.openForApplication({ applicationId: app.id, jobId: app.jobId, schoolId: app.schoolId, teacherId: app.teacherId });
    return { id: c.id };
  }
}

/** The whole conversation (latest messages). Opening it marks it read for your side. */
@Injectable()
export class GetConversationUseCase {
  constructor(
    private readonly access: ConversationAccess,
    private readonly conversations: ConversationsRepository,
    private readonly applications: ApplicationsFacade,
    private readonly labels: ConversationLabels,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string, conversationId: string): Promise<Conversation> {
    const { c, side } = await this.access.require(userId, conversationId);
    const [app, messages, label] = await Promise.all([
      this.applications.parties(c.applicationId),
      this.conversations.messages(c.id, null, MESSAGING_CONFIG.historyLimit),
      this.labels.for([c]),
    ]);
    if (!app) throw conversationNotFound();
    await this.conversations.markRead(c.id, side, this.clock.now());
    return {
      id: c.id, applicationId: c.applicationId, applicationStatus: app.status, mySide: side, ...label(c, side),
      canSend: canSendMessages(app.status), masksContacts: shouldMaskContacts(app.status),
      messages: messages.map((m) => toMessage(m, side)),
    };
  }
}

/** Polling every few seconds (decision 14): new messages since `after`, marked read. */
@Injectable()
export class PollMessagesUseCase {
  constructor(private readonly access: ConversationAccess, private readonly conversations: ConversationsRepository, private readonly applications: ApplicationsFacade, private readonly clock: Clock) {}

  async execute(userId: string, conversationId: string, after?: string) {
    const { c, side } = await this.access.require(userId, conversationId);
    const [messages, app] = await Promise.all([
      this.conversations.messages(c.id, after ? new Date(after) : null, MESSAGING_CONFIG.historyLimit),
      this.applications.parties(c.applicationId),
    ]);
    if (messages.some((m) => m.side !== side)) await this.conversations.markRead(c.id, side, this.clock.now());
    const status = app?.status ?? 'WITHDRAWN';
    return { messages: messages.map((m) => toMessage(m, side)), canSend: canSendMessages(status), masksContacts: shouldMaskContacts(status) };
  }
}

/** Send a message. Before the interview stage, phone numbers and emails are hidden. */
@Injectable()
export class SendMessageUseCase {
  constructor(private readonly access: ConversationAccess, private readonly conversations: ConversationsRepository, private readonly applications: ApplicationsFacade, private readonly uow: UnitOfWork, private readonly clock: Clock) {}

  async execute(userId: string, conversationId: string, body: string): Promise<Message> {
    const { c, side } = await this.access.require(userId, conversationId);
    const app = await this.applications.parties(c.applicationId);
    if (!app || !canSendMessages(app.status)) throw conversationClosed();
    const { text, masked } = shouldMaskContacts(app.status) ? maskContacts(body) : { text: body, masked: false };
    const m = await this.uow.run(() => this.conversations.add(c.id, { senderUserId: userId, side, body: text, masked }, this.clock.now()));
    return toMessage(m, side);
  }
}

/** Your conversations (as a teacher and/or a school team member), newest activity first, with unread counts. */
@Injectable()
export class InboxUseCase {
  constructor(private readonly conversations: ConversationsRepository, private readonly schools: SchoolsFacade, private readonly labels: ConversationLabels) {}

  private async mine(userId: string): Promise<{ c: ConversationRecord; side: Side }[]> {
    const schoolIds = await this.schools.schoolIdsOf(userId);
    const cs = await this.conversations.listFor(userId, schoolIds);
    return cs.map((c) => ({ c, side: (c.teacherId === userId ? 'TEACHER' : 'SCHOOL') as Side }));
  }

  async execute(userId: string): Promise<ConversationSummary[]> {
    const rows = await this.mine(userId);
    const label = await this.labels.for(rows.map((r) => r.c));
    return Promise.all(rows.map(async ({ c, side }) => {
      const [last, unread] = await Promise.all([this.conversations.lastMessage(c.id), this.conversations.countUnread(c, side)]);
      return {
        id: c.id, applicationId: c.applicationId, ...label(c, side), unread,
        lastMessage: last ? { body: shownBody(last), at: last.createdAt.toISOString(), fromMe: last.side === side } : null,
      };
    }));
  }

  async unreadCount(userId: string): Promise<number> {
    const rows = await this.mine(userId);
    return (await Promise.all(rows.map(({ c, side }) => this.conversations.countUnread(c, side)))).reduce((a, b) => a + b, 0);
  }
}
