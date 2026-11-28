import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CHECK_LABELS } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { DecisionForm, DocumentViewer } from '@/features/verification';
import { getCheckForReview } from '@/features/verification/server';
import { formatDate } from '@/shared/lib/format';

export const metadata = { title: 'Review document' };

export default async function ReviewCheckPage({ params }: { params: Promise<{ checkId: string }> }) {
  const c = await getCheckForReview((await params).checkId);
  if (!c) notFound();
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/verification" className="text-sm font-bold text-brand hover:underline">← Queue</Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <Card className="flex flex-col gap-3">
          <h1 className="text-xl font-extrabold text-brand-900">{CHECK_LABELS[c.type]}: {c.teacher.fullName}</h1>
          <DocumentViewer url={c.documentUrl} mime={c.documentMime} title={`${CHECK_LABELS[c.type]} of ${c.teacher.fullName}`} />
        </Card>
        <aside className="flex flex-col gap-4">
          <Card className="flex flex-col gap-2 text-sm">
            <p><span className="text-ink-muted">Name on profile:</span> <span className="font-bold">{c.teacher.fullName}</span></p>
            {c.documentNumber && <p><span className="text-ink-muted">Number given:</span> <span className="font-bold">{c.documentNumber}</span></p>}
            <p><span className="text-ink-muted">Uploaded:</span> {formatDate(c.submittedAt)}</p>
            {c.teacher.slug && <Link href={`/t/${c.teacher.slug}`} className="font-bold text-brand underline">Public profile</Link>}
            {c.otherChecks.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">{c.otherChecks.map((o) => <Badge key={o.type}>{CHECK_LABELS[o.type]}: {o.status.toLowerCase().replace('_', ' ')}</Badge>)}</div>
            )}
          </Card>
          {c.status === 'IN_REVIEW'
            ? <Card><DecisionForm kind="check" id={c.id} /></Card>
            : <Card className="text-sm text-ink-muted">Already decided: {c.status.toLowerCase()}.</Card>}
        </aside>
      </div>
    </div>
  );
}
