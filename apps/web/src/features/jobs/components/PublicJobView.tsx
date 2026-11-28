import Link from 'next/link';
import type { ReactNode } from 'react';
import { EMPLOYMENT_TYPE_LABELS, type PublicJob } from '@r2t/contracts';
import { Badge, Card, buttonClasses } from '@r2t/ui';
import { curriculumLabel, formatDate, formatNaira, levelLabel, stateName, subjectName } from '@/shared/lib/format';

/**
 * The public job page. Shows only fields in PublicJob (no street address or contact details).
 * `action` is the apply area, supplied by the page (the applications feature), so jobs doesn't depend on it.
 */
export function PublicJobView({ job: j, action }: { job: PublicJob; action?: ReactNode }) {
  return (
    <article className="flex flex-col gap-6">
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-ink">{j.school.name}</span>
          {j.school.verified && <Badge tone="brand">✓ Verified school</Badge>}
        </div>
        <h1 className="text-[28px] leading-tight font-extrabold text-brand-900">{j.title}</h1>
        <p className="text-sm text-ink-muted">
          {[`${j.area.lga}, ${stateName(j.area.stateCode)}`, EMPLOYMENT_TYPE_LABELS[j.employmentType], `Posted ${formatDate(j.postedAt)}`].join(' • ')}
        </p>
        <p className="text-2xl font-extrabold text-ink">
          {formatNaira(j.salary.minKobo)} – {formatNaira(j.salary.maxKobo)} <span className="text-base font-bold text-ink-muted">/ month</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge tone="accent">{subjectName(j.subjectCode)}</Badge>
          {j.levels.map((l) => <Badge key={l}>{levelLabel(l)}</Badge>)}
          {j.curricula.map((c) => <Badge key={c}>{curriculumLabel(c)}</Badge>)}
        </div>
        {action ? <div className="pt-2">{action}</div> : j.acceptingApplications ? (
          <div className="flex flex-col gap-1 pt-2">
            <div><Link href="/sign-in" className={buttonClasses('accent')}>Create your free teacher profile</Link></div>
            <p className="text-xs text-ink-muted">Applying through Ready 2 Teach opens very soon. Set up your profile now so you're ready.</p>
          </div>
        ) : (
          <p className="rounded-control bg-canvas px-4 py-3 text-sm font-bold text-ink-muted">This job is no longer accepting applications.</p>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 text-lg font-extrabold text-brand-900">About the role</h2>
        <p className="whitespace-pre-line leading-relaxed text-ink">{j.description}</p>
      </Card>

      {(j.requirements || j.minYearsExperience !== null || j.startDate || j.closesAt) && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold text-brand-900">Requirements &amp; dates</h2>
          {j.requirements && <p className="whitespace-pre-line leading-relaxed text-ink">{j.requirements}</p>}
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {j.minYearsExperience !== null && <li><span className="text-ink-muted">Experience:</span> {j.minYearsExperience}+ years</li>}
            {j.startDate && <li><span className="text-ink-muted">Starts:</span> {formatDate(j.startDate)}</li>}
            {j.closesAt && <li><span className="text-ink-muted">Applications close:</span> {formatDate(j.closesAt)}</li>}
          </ul>
        </Card>
      )}
    </article>
  );
}
