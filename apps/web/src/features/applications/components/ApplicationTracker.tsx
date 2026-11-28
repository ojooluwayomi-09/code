import Link from 'next/link';
import type { TeacherApplication } from '@r2t/contracts';
import { Badge, Card, buttonClasses } from '@r2t/ui';
import { formatDate, formatNaira } from '@/shared/lib/format';
import { REASON_TEXT, STATUS_TONE, statusLabel } from '../labels';
import { ApplicationActions } from './ApplicationActions';
import { StageProgress } from './StageProgress';
import { MessageButton } from '@/features/messaging';
import { InterviewCard } from '@/features/scheduling';

/** The teacher's applications, each with where it's at and what they can do. */
export function ApplicationTracker({ applications }: { applications: TeacherApplication[] }) {
  if (applications.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="text-ink">You haven&apos;t applied for any jobs yet.</p>
        <Link href="/jobs" className={buttonClasses('accent', 'px-5 py-2.5')}>Browse jobs</Link>
      </Card>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {applications.map((a) => {
        const last = a.timeline.at(-1);
        return (
          <li key={a.id}>
            <Card className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link href={`/jobs/${a.job.slug}`} className="text-lg font-extrabold text-brand-900 hover:underline">{a.job.title}</Link>
                  <p className="text-sm text-ink-muted">{a.job.schoolName} • {a.job.lga} • {formatNaira(a.job.salary.minKobo)}–{formatNaira(a.job.salary.maxKobo)}/month</p>
                </div>
                <Badge tone={STATUS_TONE[a.status]}>{statusLabel(a.status)}</Badge>
              </div>
              <StageProgress status={a.status} reached={a.timeline.map((t) => t.status)} />
              <p className="text-xs text-ink-subtle">
                Applied {formatDate(a.appliedAt)}{last && last.status !== 'APPLIED' ? ` • ${statusLabel(last.status)} ${formatDate(last.at)}` : ''}
              </p>
              {last?.reason && <p className="text-sm text-ink-muted">{REASON_TEXT[last.reason]}</p>}
              {a.status === 'INTERVIEW' && <p className="text-sm text-ink">The school can now see your phone number and may call you to arrange the interview.</p>}
              {a.status === 'OFFER' && <p className="text-sm font-bold text-ink">You have an offer! Accept it here once you&apos;ve agreed the details with the school.</p>}
              {(a.status === 'INTERVIEW' || a.status === 'OFFER') && <InterviewCard applicationId={a.id} as="TEACHER" />}
              <div className="flex flex-wrap items-start gap-3">
                <ApplicationActions applicationId={a.id} actions={a.nextActions} as="TEACHER" />
                <MessageButton applicationId={a.id} label="Message school" />
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
