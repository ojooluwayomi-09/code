import Link from 'next/link';
import { EMPLOYMENT_TYPE_LABELS, type PublicJob } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { formatDate, formatNaira, levelLabel, subjectName } from '@/shared/lib/format';

/** One job on the public jobs board. */
export function JobCard({ job: j }: { job: PublicJob }) {
  return (
    <Card className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-ink-muted">{j.school.name}{j.school.verified ? ' ✓' : ''}</span>
        <span className="text-xs text-ink-subtle">{formatDate(j.postedAt)}</span>
      </div>
      <h2 className="text-lg leading-snug font-extrabold text-brand-900">
        <Link href={`/jobs/${j.slug}`} className="hover:underline">{j.title}</Link>
      </h2>
      <p className="font-bold text-ink">{formatNaira(j.salary.minKobo)} – {formatNaira(j.salary.maxKobo)} <span className="text-sm font-normal text-ink-muted">/ month</span></p>
      <p className="text-sm text-ink-muted">{j.area.lga} • {EMPLOYMENT_TYPE_LABELS[j.employmentType]}</p>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="accent">{subjectName(j.subjectCode)}</Badge>
        {j.levels.map((l) => <Badge key={l}>{levelLabel(l)}</Badge>)}
      </div>
    </Card>
  );
}
