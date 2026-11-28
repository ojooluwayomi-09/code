import Link from 'next/link';
import { EMPLOYMENT_TYPE_LABELS, type JobsForMe } from '@r2t/contracts';
import { Card, buttonClasses } from '@r2t/ui';
import { formatNaira } from '@/shared/lib/format';
import { MatchReasons } from './MatchReasons';

const MISSING = { PROFILE: 'create your profile', SUBJECTS: 'add the subjects you teach', LOCATION: 'add your LGA' } as const;

/** Open jobs that fit the teacher, best first. `limit` for the dashboard preview. */
export function JobsForYou({ data, limit }: { data: JobsForMe; limit?: number }) {
  if (data.missing.length) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="text-ink">To see jobs matched to you, {data.missing.map((m) => MISSING[m]).join(' and ')}.</p>
        <Link href="/teacher/profile" className={buttonClasses('accent', 'px-5 py-2.5')}>Update profile</Link>
      </Card>
    );
  }
  const items = limit ? data.items.slice(0, limit) : data.items;
  if (items.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-2">
        <p className="text-ink">No new jobs match you right now. We match on subject, level, how far you'll travel and pay.</p>
        <p className="text-sm text-ink-muted">Tip: a wider travel distance or more subjects in your profile can bring up more jobs.</p>
        <Link href="/jobs" className="text-sm font-bold text-brand hover:underline">Browse all jobs →</Link>
      </Card>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map(({ job: j, reasons }) => (
        <li key={j.slug}>
          <Card className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link href={`/jobs/${j.slug}`} className="text-lg font-extrabold text-brand-900 hover:underline">{j.title}</Link>
              <span className="font-bold text-ink">{formatNaira(j.salary.minKobo)}–{formatNaira(j.salary.maxKobo)}<span className="text-sm font-normal text-ink-muted">/month</span></span>
            </div>
            <p className="text-sm text-ink-muted">{j.school.name}{j.school.verified ? ' ✓' : ''} • {j.area.lga} • {EMPLOYMENT_TYPE_LABELS[j.employmentType]}</p>
            <MatchReasons reasons={reasons} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
