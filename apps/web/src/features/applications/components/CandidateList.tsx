import Link from 'next/link';
import type { CandidateSummary } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { formatDate } from '@/shared/lib/format';
import { STATUS_TONE, statusLabel } from '../labels';

const BADGE = { NEW: null, VERIFIED: '✓ Verified', TOP_RATED: '★ Top rated' } as const;

/** A job's candidates. New ones (not yet opened) are marked so nobody is missed. */
export function CandidateList({ candidates }: { candidates: CandidateSummary[] }) {
  if (candidates.length === 0) {
    return <Card className="text-sm text-ink-muted">No applications yet. Share the job's public page to reach more teachers.</Card>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {candidates.map((c) => {
        const initials = c.teacher.fullName.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
        return (
          <li key={c.id}>
            <Card className="flex items-start gap-4">
              {c.teacher.photoUrl
                ? <img src={c.teacher.photoUrl} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-full object-cover" />
                : <div aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-50 font-extrabold text-accent-700">{initials}</div>}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/school/applications/${c.id}`} className="text-lg font-extrabold text-brand-900 hover:underline">{c.teacher.fullName}</Link>
                  {c.status === 'APPLIED' && <Badge tone="accent">New</Badge>}
                  {BADGE[c.teacher.badgeTier] && <Badge tone="brand">{BADGE[c.teacher.badgeTier]}</Badge>}
                </div>
                {c.teacher.headline && <p className="truncate text-sm text-ink">{c.teacher.headline}</p>}
                <p className="text-xs text-ink-muted">
                  {[c.teacher.yearsExperience !== null && `${c.teacher.yearsExperience} yrs`, c.teacher.area?.lga, `profile ${c.teacher.strengthPercent}% complete`, `applied ${formatDate(c.appliedAt)}`, c.noteCount > 0 && `${c.noteCount} note${c.noteCount > 1 ? 's' : ''}`]
                    .filter(Boolean).join(' • ')}
                </p>
              </div>
              <Badge tone={STATUS_TONE[c.status]}>{statusLabel(c.status)}</Badge>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
