import Link from 'next/link';
import type { Notification } from '@r2t/contracts';
import { Card, cx } from '@r2t/ui';
import { formatDate } from '@/shared/lib/format';

export function NotificationList({ items }: { items: Notification[] }) {
  if (items.length === 0) return <Card className="text-sm text-ink-muted">No notifications yet. We&apos;ll let you know when something happens.</Card>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((n) => {
        const inner = (
          <Card className={cx('flex flex-col gap-1', !n.readAt && 'border-l-4 border-l-accent')}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-extrabold text-brand-900">{n.title}</p>
              <span className="shrink-0 text-xs text-ink-subtle">{formatDate(n.createdAt)}</span>
            </div>
            <p className="text-sm text-ink">{n.body}</p>
          </Card>
        );
        return <li key={n.id}>{n.link ? <Link href={n.link} className="block hover:opacity-90">{inner}</Link> : inner}</li>;
      })}
    </ul>
  );
}
