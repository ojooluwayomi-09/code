import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@r2t/ui';
import { requireSession } from '@/features/auth/server';
import { STATUS_TONE, statusLabel } from '@/features/applications';
import { ConversationView } from '@/features/messaging';
import { getConversation } from '@/features/messaging/server';

export const metadata: Metadata = { title: 'Conversation', robots: { index: false } };

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  await requireSession();
  const c = await getConversation((await params).conversationId);
  if (!c) notFound();
  const isSchoolSide = c.mySide === 'SCHOOL';
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 py-8 sm:px-6">
      <Link href="/messages" className="text-sm font-bold text-brand hover:underline">← All messages</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">{c.counterpart.name}</h1>
          <p className="text-sm text-ink-muted">
            About <Link href={`/jobs/${c.job.slug}`} className="font-bold text-brand hover:underline">{c.job.title}</Link>
            {isSchoolSide && <> · <Link href={`/school/applications/${c.applicationId}`} className="font-bold text-brand hover:underline">Candidate</Link></>}
          </p>
        </div>
        <Badge tone={STATUS_TONE[c.applicationStatus]}>{statusLabel(c.applicationStatus)}</Badge>
      </div>
      <ConversationView initial={c} />
    </div>
  );
}
