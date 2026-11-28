import 'server-only';
import Link from 'next/link';
import { getUnreadMessages } from '../server/get-messages';

/** "Messages" with an unread count, for the signed-in headers. */
export async function MessagesLink() {
  const unread = await getUnreadMessages();
  return (
    <Link href="/messages" className="inline-flex items-center gap-1.5 rounded-control px-2 py-1 text-sm font-bold text-brand hover:bg-accent-50" aria-label={unread ? `Messages, ${unread} unread` : 'Messages'}>
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
      {unread > 0 && <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs text-on-accent">{unread > 99 ? '99+' : unread}</span>}
    </Link>
  );
}
