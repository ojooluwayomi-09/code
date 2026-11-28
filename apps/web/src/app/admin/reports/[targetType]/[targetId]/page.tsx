import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MODERATION_ACTION_LABELS, REPORT_REASON_LABELS } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { CaseDecisionForm, TARGET_LABEL } from '@/features/moderation';
import { getReportCase } from '@/features/moderation/server';
import { formatDate } from '@/shared/lib/format';

export const metadata = { title: 'Report' };

const STATUS: Record<string, string> = { OPEN: 'Open', DISMISSED: 'Dismissed', ACTIONED: 'Acted on' };

export default async function ReportCasePage({ params }: { params: Promise<{ targetType: string; targetId: string }> }) {
  const { targetType, targetId } = await params;
  const c = await getReportCase(targetType, targetId);
  if (!c) notFound();
  const open = c.reports.filter((r) => r.status === 'OPEN').length;
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/reports" className="text-sm font-bold text-brand hover:underline">← Reports</Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{TARGET_LABEL[c.targetType]}</Badge>
              {c.priority === 'HIGH' && open > 0 && <Badge tone="danger">Urgent</Badge>}
              {c.state.hidden && <Badge tone="warning">Hidden</Badge>}
              {c.state.suspendedAccounts > 0 && <Badge tone="danger">{c.state.suspendedAccounts === 1 ? 'Account suspended' : `${c.state.suspendedAccounts} accounts suspended`}</Badge>}
            </div>
            <h1 className="text-xl font-extrabold text-brand-900">{c.label}</h1>
            {c.content && <blockquote className="whitespace-pre-line rounded-control border-l-4 border-line bg-canvas px-4 py-3 text-sm text-ink">{c.content}</blockquote>}
            {c.link && <Link href={c.link} className="text-sm font-bold text-brand underline" target="_blank">Open the {c.targetType === 'JOB' ? 'job page' : 'public profile'}{c.state.hidden ? ' (hidden from the public)' : ''}</Link>}
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-extrabold text-brand-900">Reports ({c.reports.length})</h2>
            <ul className="flex flex-col divide-y divide-line">
              {c.reports.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-ink">{REPORT_REASON_LABELS[r.reason]}</span>
                    <Badge tone={r.status === 'OPEN' ? 'accent' : 'neutral'}>{STATUS[r.status]}</Badge>
                  </div>
                  {r.details && <p className="whitespace-pre-line text-sm text-ink">{r.details}</p>}
                  <p className="text-xs text-ink-subtle">{formatDate(r.at)} · reporter {r.reporterId.slice(-8)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <aside className="flex flex-col gap-4">
          <Card><CaseDecisionForm targetType={c.targetType} targetId={c.targetId} allowed={c.allowedActions} /></Card>
          <Card className="flex flex-col gap-2">
            <h2 className="text-sm font-extrabold text-brand-900">History</h2>
            {c.history.length === 0 ? <p className="text-sm text-ink-muted">No decisions yet.</p> : (
              <ol className="flex flex-col gap-2 text-sm">
                {c.history.map((h, i) => (
                  <li key={i}>
                    <p className="font-bold text-ink">{MODERATION_ACTION_LABELS[h.action]}{h.accounts > 0 ? ` (${h.accounts} ${h.accounts === 1 ? 'account' : 'accounts'})` : ''}</p>
                    <p className="text-ink-muted">{h.note}</p>
                    <p className="text-xs text-ink-subtle">{formatDate(h.at)}{h.automatic ? ' · automatic' : ''}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
