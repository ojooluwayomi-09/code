import { beforeEach, describe, expect, it } from 'vitest';
import { CONTACT_HIDDEN } from '@r2t/domain';
import { ErrorCode, MESSAGE_REMOVED_TEXT, type ApplicationStatus, type SchoolMemberRole } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import type { ConversationRecord, MessageRecord, Side } from '../messaging.types';
import { MessagingFacade } from '../messaging.facade';
import { UnreadReminderJob } from '../reminder.job';
import { ConversationAccess } from '../use-cases/access';
import {
  ConversationLabels, GetConversationUseCase, InboxUseCase, OpenConversationUseCase, PollMessagesUseCase, SendMessageUseCase,
} from '../use-cases/conversation.use-cases';

class FakeConversations {
  rows: ConversationRecord[] = [];
  msgs: (MessageRecord & { conversationId: string })[] = [];
  private n = 0;
  async openForApplication(d: { applicationId: string; jobId: string; schoolId: string; teacherId: string }) {
    let c = this.rows.find((r) => r.applicationId === d.applicationId);
    if (!c) {
      c = { id: `c${++this.n}`, ...d, lastMessageAt: null, lastTeacherMessageAt: null, lastSchoolMessageAt: null, teacherLastReadAt: null, schoolLastReadAt: null, teacherRemindedAt: null, schoolRemindedAt: null };
      this.rows.push(c);
    }
    return c;
  }
  async findById(id: string) { return this.rows.find((r) => r.id === id) ?? null; }
  async listFor(teacherId: string, schoolIds: string[]) { return this.rows.filter((r) => r.lastMessageAt && (r.teacherId === teacherId || schoolIds.includes(r.schoolId))); }
  async messages(id: string, after: Date | null) { return this.msgs.filter((m) => m.conversationId === id && (!after || m.createdAt > after)); }
  async lastMessage(id: string) { return this.msgs.filter((m) => m.conversationId === id).at(-1) ?? null; }
  async countUnread(c: ConversationRecord, side: Side) {
    const read = side === 'TEACHER' ? c.teacherLastReadAt : c.schoolLastReadAt;
    return this.msgs.filter((m) => m.conversationId === c.id && m.side !== side && (!read || m.createdAt > read)).length;
  }
  async add(id: string, d: { senderUserId: string; side: Side; body: string; masked: boolean }, at: Date) {
    const m = { id: `m${this.msgs.length}`, conversationId: id, ...d, removedAt: null as Date | null, createdAt: at };
    this.msgs.push(m);
    const c = this.rows.find((r) => r.id === id)!;
    Object.assign(c, d.side === 'TEACHER' ? { lastMessageAt: at, lastTeacherMessageAt: at, teacherLastReadAt: at } : { lastMessageAt: at, lastSchoolMessageAt: at, schoolLastReadAt: at });
    return m;
  }
  async markRead(id: string, side: Side, at: Date) { Object.assign(this.rows.find((r) => r.id === id)!, side === 'TEACHER' ? { teacherLastReadAt: at } : { schoolLastReadAt: at }); }
  async recentlyActive() { return this.rows.filter((r) => r.lastMessageAt); }
  async findMessage(id: string) {
    const m = this.msgs.find((x) => x.id === id);
    return m ? { message: m, conversation: this.rows.find((r) => r.id === m.conversationId)! } : null;
  }
  async setRemoved(id: string, at: Date | null) { const m = this.msgs.find((x) => x.id === id); if (m) m.removedAt = at; return Boolean(m); }
  async markReminded(id: string, side: Side, at: Date) { Object.assign(this.rows.find((r) => r.id === id)!, side === 'TEACHER' ? { teacherRemindedAt: at } : { schoolRemindedAt: at }); }
}

const app = { id: 'app-1', jobId: 'job-1', schoolId: 'school-1', teacherId: 'teacher', status: 'SHORTLISTED' as ApplicationStatus };
const applications = { async parties(id: string) { return id === app.id ? { ...app } : null; } };
const roles: Record<string, SchoolMemberRole> = { owner: 'OWNER', recruiter: 'RECRUITER' };
const schools = {
  async roleOf(userId: string, schoolId: string) { return schoolId === 'school-1' ? roles[userId] ?? null : null; },
  async schoolIdsOf(userId: string) { return roles[userId] ? ['school-1'] : []; },
  async publicSummaries() { return new Map([['school-1', { name: 'Bright Future' }]]); },
};
const jobs = { async summaries() { return new Map([['job-1', { title: 'SSS Maths', slug: 'sss-maths' }]]); } };
const teachers = { async candidateCards() { return new Map([['teacher', { fullName: 'Amara Okafor', photoUrl: null }]]); } };
const events = { published: [] as { name: string; payload: { recipientSide: string } }[], async publish(e: never) { this.published.push(e); } };
const uow = { run: <T,>(fn: () => Promise<T>) => fn() };
let now = new Date('2027-01-10T09:00:00Z');
const clock = { now: () => new Date(now) };
const later = (min: number) => { now = new Date(now.getTime() + min * 60_000); };
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('messaging', () => {
  let repo: FakeConversations, open: OpenConversationUseCase, get: GetConversationUseCase, poll: PollMessagesUseCase, send: SendMessageUseCase, inbox: InboxUseCase, job: UnreadReminderJob;
  beforeEach(() => {
    repo = new FakeConversations(); events.published = []; app.status = 'SHORTLISTED'; now = new Date('2027-01-10T09:00:00Z');
    const access = new ConversationAccess(repo as never, schools as never);
    const labels = new ConversationLabels(jobs as never, schools as never, teachers as never);
    open = new OpenConversationUseCase(applications as never, access, repo as never);
    get = new GetConversationUseCase(access, repo as never, applications as never, labels, clock as never);
    poll = new PollMessagesUseCase(access, repo as never, applications as never, clock as never);
    send = new SendMessageUseCase(access, repo as never, applications as never, uow as never, clock as never);
    inbox = new InboxUseCase(repo as never, schools as never, labels);
    job = new UnreadReminderJob(repo as never, events as never, uow as never, clock as never, { ROLE: 'http', OUTBOX_POLL_MS: 0 } as never);
  });

  it('teacher and school team share one conversation per application; outsiders cannot open it', async () => {
    const a = await open.execute('owner', 'app-1');
    expect((await open.execute('teacher', 'app-1')).id).toBe(a.id);
    expect((await open.execute('recruiter', 'app-1')).id).toBe(a.id);
    expect(await codeOf(open.execute('stranger', 'app-1'))).toBe(ErrorCode.CONVERSATION_NOT_FOUND);
    expect(await codeOf(get.execute('stranger', a.id))).toBe(ErrorCode.CONVERSATION_NOT_FOUND);
  });

  it('before the interview, phone numbers and emails are hidden; from the interview they are not', async () => {
    const { id } = await open.execute('teacher', 'app-1');
    const m = await send.execute('teacher', id, 'Call me on 0803 123 4567 or amara@gmail.com');
    expect(m).toMatchObject({ masked: true, fromMe: true, side: 'TEACHER', body: `Call me on ${CONTACT_HIDDEN} or ${CONTACT_HIDDEN}` });
    app.status = 'INTERVIEW';
    expect((await send.execute('owner', id, 'Our number is 0803 999 0000')).masked).toBe(false);
    expect((await get.execute('teacher', id)).masksContacts).toBe(false);
  });

  it('read-only once the application ends without a hire', async () => {
    const { id } = await open.execute('teacher', 'app-1');
    app.status = 'REJECTED';
    expect(await codeOf(send.execute('owner', id, 'hello'))).toBe(ErrorCode.CONVERSATION_CLOSED);
    expect((await get.execute('teacher', id)).canSend).toBe(false);
  });

  it('unread counts per side; opening or polling marks read; inbox shows the other party', async () => {
    const { id } = await open.execute('owner', 'app-1');
    later(1); await send.execute('owner', id, 'Hello Amara');
    later(1); await send.execute('recruiter', id, 'Are you free Monday?');
    expect(await inbox.unreadCount('teacher')).toBe(2);
    expect(await inbox.unreadCount('owner')).toBe(0); // own side's messages are not unread
    const [row] = await inbox.execute('teacher');
    expect(row).toMatchObject({ counterpart: { name: 'Bright Future' }, job: { title: 'SSS Maths' }, unread: 2, lastMessage: { body: 'Are you free Monday?', fromMe: false } });
    later(1); await poll.execute('teacher', id);
    expect(await inbox.unreadCount('teacher')).toBe(0);
    const [schoolRow] = await inbox.execute('owner');
    expect(schoolRow!.counterpart.name).toBe('Amara Okafor');
  });

  it('moderation: only people in the chat can look a message up to report it; removed messages are replaced for both sides', async () => {
    const access = new ConversationAccess(repo as never, schools as never);
    const facade = new MessagingFacade(repo as never, access);
    const { id } = await open.execute('owner', 'app-1');
    const m = await send.execute('owner', id, 'Pay N20,000 to apply');
    expect(await facade.messageForReport(m.id, 'teacher')).toMatchObject({ body: 'Pay N20,000 to apply', senderUserId: 'owner', side: 'SCHOOL', viewerSide: 'TEACHER', schoolId: 'school-1' });
    expect(await facade.messageForReport(m.id, 'stranger')).toBeNull();
    expect(await facade.messageForReport('missing', 'teacher')).toBeNull();
    expect(await facade.isRemoved(m.id)).toBe(false);
    await facade.setRemoved(m.id, true, now);
    expect(await facade.isRemoved(m.id)).toBe(true);
    expect((await get.execute('teacher', id)).messages[0]).toMatchObject({ body: MESSAGE_REMOVED_TEXT, removed: true });
    expect((await inbox.execute('owner'))[0]!.lastMessage!.body).toBe(MESSAGE_REMOVED_TEXT);
    await facade.setRemoved(m.id, false, now);
    expect((await get.execute('teacher', id)).messages[0]).toMatchObject({ body: 'Pay N20,000 to apply', removed: false });
  });

  it('polling returns only newer messages', async () => {
    const { id } = await open.execute('owner', 'app-1');
    const first = await send.execute('owner', id, 'one');
    later(1); await send.execute('owner', id, 'two');
    expect((await poll.execute('teacher', id, first.at)).messages.map((m) => m.body)).toEqual(['two']);
  });

  it('one reminder after 10 unread minutes, to the side that has not read', async () => {
    const { id } = await open.execute('owner', 'app-1');
    await send.execute('owner', id, 'Hello');
    later(9); expect(await job.run()).toBe(0);
    later(1); expect(await job.run()).toBe(1);
    expect(events.published.map((e) => e.payload.recipientSide)).toEqual(['TEACHER']);
    later(5); expect(await job.run()).toBe(0); // already reminded
  });
});
