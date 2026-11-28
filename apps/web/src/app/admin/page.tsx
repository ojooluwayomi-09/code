import Link from 'next/link';
import { Card } from '@r2t/ui';
import { getReportQueue } from '@/features/moderation/server';
import { getReviewQueue } from '@/features/verification/server';

export const metadata = { title: 'Admin' };

function Tile({ href, title, count, detail, urgent }: { href: string; title: string; count: number; detail: string; urgent?: number }) {
  return (
    <Link href={href} className="block">
      <Card className="flex h-full flex-col gap-1 transition hover:border-brand">
        <p className="text-sm font-bold text-ink-muted">{title}</p>
        <p className="text-3xl font-extrabold text-brand-900">{count}</p>
        <p className="text-sm text-ink-muted">{detail}</p>
        {urgent ? <p className="text-sm font-bold text-danger">{urgent} urgent</p> : null}
      </Card>
    </Link>
  );
}

/** The review team's starting point: what's waiting, with links to each queue. */
export default async function AdminHome() {
  const [reports, verification] = await Promise.all([getReportQueue(), getReviewQueue()]);
  const urgent = reports.items.filter((c) => c.priority === 'HIGH').length;
  const waiting = reports.items.length + verification.teacherChecks.length + verification.schools.length;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-900">Review team</h1>
        <p className="text-sm text-ink-muted">{waiting === 0 ? 'Nothing waiting. 🎉' : `${waiting} ${waiting === 1 ? 'thing needs' : 'things need'} a decision.`}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile href="/admin/reports" title="Reports" count={reports.items.length} detail="Reported profiles, jobs and messages" urgent={urgent} />
        <Tile href="/admin/verification" title="Teacher documents" count={verification.teacherChecks.length} detail="ID, degree and TRCN to check" />
        <Tile href="/admin/verification" title="Schools" count={verification.schools.length} detail="CAC registrations to check" />
      </div>
      <Card className="flex flex-col gap-1 text-sm text-ink-muted">
        <p className="font-bold text-ink">Good to know</p>
        <p>• You can&apos;t decide on reports about yourself or your own school, or review your own documents.</p>
        <p>• Anything reported by 3 different people is hidden automatically until you decide.</p>
        <p>• Notes you write are kept in the case history and never shown to the people involved.</p>
      </Card>
    </div>
  );
}
