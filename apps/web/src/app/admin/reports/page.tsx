import Link from 'next/link';
import { REPORT_REASON_LABELS } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { TARGET_LABEL } from '@/features/moderation';
import { getReportQueue } from '@/features/moderation/server';
import { formatDate } from '@/shared/lib/format';

export const metadata = { title: 'Reports' };

export default async function ReportsQueuePage() {
  const { items } = await getReportQueue();
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-extrabold text-brand-900">Reports ({items.length})</h1>
      <p className="-mt-2 text-sm text-ink-muted">Grouped by what was reported. Urgent first (scams, harassment, or 3+ people), then oldest.</p>
      {items.length === 0 ? <Card className="text-sm text-ink-muted">No open reports. 🎉</Card> : (
        <ul className="flex flex-col gap-2">
          {items.map((c) => (
            <li key={`${c.targetType}:${c.targetId}`}>
              <Card className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/admin/reports/${c.targetType.toLowerCase()}/${c.targetId}`} className="font-extrabold text-brand-900 hover:underline">{c.label}</Link>
                  <div className="flex items-center gap-2">
                    {c.priority === 'HIGH' && <Badge tone="danger">Urgent</Badge>}
                    <Badge>{TARGET_LABEL[c.targetType]}</Badge>
                  </div>
                </div>
                <p className="text-sm text-ink-muted">
                  {c.openReports} {c.openReports === 1 ? 'report' : 'reports'}: {c.reasons.map((r) => REPORT_REASON_LABELS[r]).join(' · ')}
                </p>
                <p className="text-xs text-ink-subtle">First reported {formatDate(c.firstReportedAt)}{c.openReports > 1 ? ` · latest ${formatDate(c.lastReportedAt)}` : ''}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
