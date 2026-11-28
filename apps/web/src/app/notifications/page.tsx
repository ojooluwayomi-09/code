import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/features/auth/server';
import { MarkAllRead, NotificationList } from '@/features/notifications';
import { getNotifications } from '@/features/notifications/server';
import { homeFor } from '@/shared/auth/home-for';

export const metadata: Metadata = { title: 'Notifications', robots: { index: false } };

export default async function NotificationsPage() {
  const user = await requireSession();
  const { items, unread } = await getNotifications();
  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <Link href={homeFor(user.roles)} className="text-sm font-bold text-brand hover:underline">← Back</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">Notifications</h1>
        <p className="text-sm text-ink-muted">Choose email and text alerts in <Link href="/account" className="font-bold text-brand underline">your account</Link>.</p>
      </div>
      <NotificationList items={items} />
      <MarkAllRead unread={unread} />
    </div>
  );
}
