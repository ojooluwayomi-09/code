import Link from 'next/link';
import type { ConversationSummary } from '@r2t/contracts';
import { Card, cx } from '@r2t/ui';
import { formatDate } from '@/shared/lib/format';

export function Inbox({ items }: { items: ConversationSummary[] }) {
  if (items.length === 0) {
    return <Card className="text-sm text-ink-muted">No messages yet. Conversations start from an application: schools from the candidate page, teachers from <span className="font-bold">My applications</span>.</Card>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((c) => (
        <li key={c.id}>
          <Link href={`/messages/${c.id}`} className="block hover:opacity-90">
            <Card className={cx('flex items-start justify-between gap-3', c.unread > 0 && 'border-l-4 border-l-accent')}>
              <div className="min-w-0">
                <p className="font-extrabold text-brand-900">{c.counterpart.name}</p>
                <p className="text-xs text-ink-muted">{c.job.title}</p>
                {c.lastMessage && <p className="mt-1 truncate text-sm text-ink">{c.lastMessage.fromMe ? 'You: ' : ''}{c.lastMessage.body}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {c.lastMessage && <span className="text-xs text-ink-subtle">{formatDate(c.lastMessage.at)}</span>}
                {c.unread > 0 && <span className="rounded-full bg-accent px-2 text-xs font-bold text-on-accent">{c.unread}</span>}
              </div>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
