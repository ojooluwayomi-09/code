import 'server-only';
import { ApiError } from '@r2t/api-client';
import { messagingRoutes, withParams, type Conversation, type ConversationSummary } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export async function getInbox(): Promise<ConversationSummary[]> {
  return (await serverApi.call(messagingRoutes.inbox)).items;
}

export async function getUnreadMessages(): Promise<number> {
  return (await serverApi.call(messagingRoutes.unreadCount).catch(() => ({ unread: 0 }))).unread;
}

/** Opening it marks it read. Null if it doesn't exist or isn't yours. */
export async function getConversation(conversationId: string): Promise<Conversation | null> {
  try {
    return await serverApi.call(withParams(messagingRoutes.get, { conversationId }));
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
    throw err;
  }
}
