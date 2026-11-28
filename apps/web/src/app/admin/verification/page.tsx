import Link from 'next/link';
import { CHECK_LABELS } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { getReviewQueue } from '@/features/verification/server';
import { formatDate } from '@/shared/lib/format';

export const metadata = { title: 'Verification queue' };

export default async function VerificationQueuePage() {
  const q = await getReviewQueue();
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-extrabold text-brand-900">Teacher documents ({q.teacherChecks.length})</h1>
        <p className="-mt-2 text-sm text-ink-muted">Check the name matches across ID, degree and TRCN. Oldest first.</p>
        {q.teacherChecks.length === 0 ? <Card className="text-sm text-ink-muted">Nothing waiting. 🎉</Card> : (
          <ul className="flex flex-col gap-2">
            {q.teacherChecks.map((c) => (
              <li key={c.id}>
                <Card className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/admin/verification/checks/${c.id}`} className="font-extrabold text-brand-900 hover:underline">{c.teacher.fullName}</Link>
                  <div className="flex items-center gap-3"><Badge>{CHECK_LABELS[c.type]}</Badge><span className="text-xs text-ink-subtle">{formatDate(c.submittedAt)}</span></div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold text-brand-900">Schools ({q.schools.length})</h2>
        <p className="-mt-2 text-sm text-ink-muted">Look up the CAC number on the CAC public search and compare the name and address.</p>
        {q.schools.length === 0 ? <Card className="text-sm text-ink-muted">Nothing waiting.</Card> : (
          <ul className="flex flex-col gap-2">
            {q.schools.map((s) => (
              <li key={s.id}>
                <Card className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/admin/verification/schools/${s.id}`} className="font-extrabold text-brand-900 hover:underline">{s.name}</Link>
                  <div className="flex items-center gap-3 text-sm text-ink-muted">
                    <span>{s.cacNumber} • {s.lga}</span>
                    {s.hasCacDocument && <Badge>Certificate attached</Badge>}
                    {s.requestedAt && <span className="text-xs text-ink-subtle">{formatDate(s.requestedAt)}</span>}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
