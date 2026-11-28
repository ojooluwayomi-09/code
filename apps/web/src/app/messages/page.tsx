import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/features/auth/server';
import { Inbox } from '@/features/messaging';
import { getInbox } from '@/features/messaging/server';
import { homeFor } from '@/shared/auth/home-for';

export const metadata: Metadata = { title: 'Messages', robots: { index: false } };

export default async function MessagesPage() {
  const user = await requireSession();
  const items = await getInbox();
  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <Link href={homeFor(user.roles)} className="text-sm font-bold text-brand hover:underline">← Back</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">Messages</h1>
      </div>
      <Inbox items={items} />
    </div>
  );
}
