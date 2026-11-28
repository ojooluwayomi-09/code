import Link from 'next/link';
import type { Job } from '@r2t/contracts';
import { Badge, Card, buttonClasses } from '@r2t/ui';
import { formatDate, formatNaira, subjectName } from '@/shared/lib/format';
import { JOB_STATUS } from '../labels';

/** The school's jobs, newest activity first. */
export function SchoolJobList({ jobs, counts = {}, views = {} }: { jobs: Job[]; counts?: Record<string, { total: number; unseen: number }>; views?: Record<string, { last7Days: number; total: number }> }) {
  if (jobs.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="text-ink">No jobs yet. Posting takes about two minutes, and we show you typical pay as you go.</p>
        <Link href="/school/jobs/new" className={buttonClasses('accent', 'px-5 py-2.5')}>Post your first job</Link>
      </Card>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((j) => (
        <li key={j.id}>
          <Card className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <Link href={`/school/jobs/${j.id}`} className="text-lg font-extrabold text-brand-900 hover:underline">{j.title}</Link>
              <p className="text-sm text-ink-muted">
                {subjectName(j.subjectCode)} • {formatNaira(j.salary.minKobo)}–{formatNaira(j.salary.maxKobo)} • {j.postedAt ? `posted ${formatDate(j.postedAt)}` : 'not published yet'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {views[j.id] && <span className="text-sm text-ink-muted">{views[j.id]!.total} view{views[j.id]!.total === 1 ? '' : 's'} •</span>}
              {counts[j.id] && <span className="text-sm text-ink-muted">{counts[j.id]!.total} applicant{counts[j.id]!.total === 1 ? '' : 's'}</span>}
              {counts[j.id]?.unseen ? <Badge tone="accent">{counts[j.id]!.unseen} new</Badge> : null}
              <Badge tone={JOB_STATUS[j.status].tone}>{JOB_STATUS[j.status].label}</Badge>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
