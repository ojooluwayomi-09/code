import { z } from 'zod';
import { ApplicationStatusSchema } from '../applications/application.schema';
import { defineRoute } from '../common/route';

/** Shown instead of a message the review team removed. */
export const MESSAGE_REMOVED_TEXT = 'This message was removed by the Ready 2 Teach team.';

export const SenderSideSchema = z.enum(['TEACHER', 'SCHOOL']);

export const MessageSchema = z.object({
  id: z.string(),
  body: z.string(),
  at: z.string().datetime(),
  fromMe: z.boolean(),
  /** Which side sent it. School messages may come from any team member. */
  side: SenderSideSchema,
  /** A phone number or email in it was hidden (before the interview stage). */
  masked: z.boolean(),
  /** Removed by the review team; `body` is MESSAGE_REMOVED_TEXT. */
  removed: z.boolean(),
});
export type Message = z.infer<typeof MessageSchema>;

const Counterpart = z.object({ name: z.string(), photoUrl: z.string().nullable() });
const JobRef = z.object({ title: z.string(), slug: z.string() });

/** One row in an inbox. */
export const ConversationSummarySchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  job: JobRef,
  /** The school (for a teacher) or the teacher (for a school). */
  counterpart: Counterpart,
  lastMessage: z.object({ body: z.string(), at: z.string().datetime(), fromMe: z.boolean() }).nullable(),
  unread: z.number().int(),
});
export type ConversationSummary = z.infer<typeof ConversationSummarySchema>;

export const ConversationSchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  applicationStatus: ApplicationStatusSchema,
  /** Which side the viewer is on. */
  mySide: SenderSideSchema,
  job: JobRef,
  counterpart: Counterpart,
  /** False once the application was declined or withdrawn (read-only). */
  canSend: z.boolean(),
  /** True before the interview stage: phone numbers and emails in new messages are hidden. */
  masksContacts: z.boolean(),
  messages: z.array(MessageSchema),
});
export type Conversation = z.infer<typeof ConversationSchema>;

export const SendMessageSchema = z.object({ body: z.string().trim().min(1, 'Write a message').max(2000, 'Keep it under 2,000 characters') });
export type SendMessage = z.infer<typeof SendMessageSchema>;

export const PollMessagesQuerySchema = z.object({ after: z.string().datetime().optional() });

export const messagingRoutes = {
  inbox: defineRoute({ method: 'GET', path: '/conversations', response: z.object({ items: z.array(ConversationSummarySchema) }), auth: 'session' }),
  unreadCount: defineRoute({ method: 'GET', path: '/conversations/unread-count', response: z.object({ unread: z.number().int() }), auth: 'session' }),
  /** Open the conversation for an application (created on first use). Either the teacher or the school team can. */
  openForApplication: defineRoute({ method: 'POST', path: '/applications/:applicationId/conversation', response: z.object({ id: z.string() }), auth: 'session' }),
  /** Full conversation; marks it read for the viewer's side. */
  get: defineRoute({ method: 'GET', path: '/conversations/:conversationId', response: ConversationSchema, auth: 'session' }),
  /** Polling (every few seconds): messages newer than `after`, and marks them read. */
  poll: defineRoute({
    method: 'GET', path: '/conversations/:conversationId/messages', query: PollMessagesQuerySchema,
    response: z.object({ messages: z.array(MessageSchema), canSend: z.boolean(), masksContacts: z.boolean() }), auth: 'session',
  }),
  send: defineRoute({ method: 'POST', path: '/conversations/:conversationId/messages', body: SendMessageSchema, response: MessageSchema, auth: 'session' }),
};
