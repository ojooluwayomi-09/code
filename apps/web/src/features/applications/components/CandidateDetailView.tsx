import Link from 'next/link';
import type { AvailabilitySlot, CandidateDetail } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { curriculumLabel, EDUCATION_LABELS, formatDate, formatNaira, levelLabel, stateName, subjectName } from '@/shared/lib/format';
import { REASON_TEXT, STATUS_TONE, statusLabel } from '../labels';
import { ApplicationActions } from './ApplicationActions';
import { NotesPanel } from './NotesPanel';
import { MessageButton } from '@/features/messaging';
import { InterviewCard } from '@/features/scheduling';
import { StageProgress } from './StageProgress';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const slotText = (s: AvailabilitySlot) => `${DAYS[s.weekday]} ${hhmm(s.startMin)}–${hhmm(s.endMin)}`;
const BADGE = { NEW: null, VERIFIED: '✓ Verified teacher', TOP_RATED: '★ Top rated' } as const;

/** Everything a school needs to decide on one candidate. Includes what teachers share only with schools they apply to. */
export function CandidateDetailView({ c }: { c: CandidateDetail }) {
  const t = c.teacher;
  const initials = t.fullName.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const lastReason = c.timeline.at(-1)?.reason;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {t.photoUrl
            ? <img src={t.photoUrl} alt={`Photo of ${t.fullName}`} width={80} height={80} className="h-20 w-20 shrink-0 rounded-full object-cover" />
            : <div aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-accent-50 text-2xl font-extrabold text-accent-700">{initials}</div>}
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-extrabold text-brand-900">{t.fullName}</h1>
            {t.headline && <p className="text-ink">{t.headline}</p>}
            <p className="text-sm text-ink-muted">
              {[t.location && `${t.location.lga}, ${stateName(t.location.stateCode)}`, t.yearsExperience !== undefined && `${t.yearsExperience} yrs experience`, t.educationLevel && EDUCATION_LABELS[t.educationLevel]].filter(Boolean).join(' • ')}
            </p>
            <div className="flex flex-wrap gap-2">
              {BADGE[t.badgeTier] && <Badge tone="brand">{BADGE[t.badgeTier]}</Badge>}
              <Badge>Profile {t.strength.percent}% complete</Badge>
              {t.isPublic && <Link href={`/t/${t.slug}`} className="text-sm font-bold text-brand hover:underline">Public profile →</Link>}
            </div>
          </div>
        </Card>

        {c.coverNote && (
          <Card>
            <h2 className="mb-2 text-lg font-extrabold text-brand-900">Their note to you</h2>
            <p className="whitespace-pre-line text-ink">{c.coverNote}</p>
          </Card>
        )}

        {(t.videoUrl || t.videoEmbedUrl) && (
          <Card className="flex flex-col gap-2">
            <h2 className="text-lg font-extrabold text-brand-900">Video intro</h2>
            {t.videoUrl
              ? <video src={t.videoUrl} controls preload="none" className="aspect-video w-full rounded-card bg-brand-900" />
              : <a href={t.videoEmbedUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">Watch on {t.videoEmbedUrl?.includes('vimeo') ? 'Vimeo' : 'YouTube'}</a>}
          </Card>
        )}

        {t.bio && (
          <Card>
            <h2 className="mb-2 text-lg font-extrabold text-brand-900">About</h2>
            <p className="whitespace-pre-line leading-relaxed text-ink">{t.bio}</p>
          </Card>
        )}

        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold text-brand-900">Teaches</h2>
          <ul className="flex flex-col gap-2">
            {t.subjects.map((s) => (
              <li key={s.subjectCode} className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-ink">{subjectName(s.subjectCode)}</span>
                {s.levels.map((l) => <Badge key={l}>{levelLabel(l)}</Badge>)}
                {s.yearsExperience !== undefined && <span className="text-sm text-ink-muted">{s.yearsExperience} yrs</span>}
              </li>
            ))}
          </ul>
          {t.curricula.length > 0 && <p className="text-sm text-ink-muted">Curricula: <span className="font-bold text-ink">{t.curricula.map(curriculumLabel).join(', ')}</span></p>}
        </Card>

        <Card className="flex flex-col gap-2">
          <h2 className="text-lg font-extrabold text-brand-900">Pay, travel &amp; availability</h2>
          <p className="-mt-1 text-xs text-ink-subtle">Shared only with schools they apply to.</p>
          <ul className="flex flex-col gap-1 text-sm text-ink">
            <li><span className="text-ink-muted">Expected pay:</span> {t.salary ? `${formatNaira(t.salary.minKobo)} – ${formatNaira(t.salary.maxKobo)} / month` : 'Not given'}</li>
            <li><span className="text-ink-muted">Will travel up to:</span> {t.maxCommuteKm !== undefined ? `${t.maxCommuteKm} km` : 'Not given'}</li>
            <li><span className="text-ink-muted">Available:</span> {t.availability.length ? t.availability.map(slotText).join(', ') : 'Not given'}</li>
          </ul>
        </Card>

        {t.portfolio.length > 0 && (
          <Card className="flex flex-col gap-2">
            <h2 className="text-lg font-extrabold text-brand-900">Portfolio</h2>
            <ul className="flex flex-col gap-1">
              {t.portfolio.map((p) => (
                <li key={p.id}><a href={p.url} target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">{p.title}</a></li>
              ))}
            </ul>
            <p className="text-xs text-ink-subtle">Links expire after 10 minutes. Reload the page to get fresh ones.</p>
          </Card>
        )}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-brand-900">Status</h2>
            <Badge tone={STATUS_TONE[c.status]}>{statusLabel(c.status)}</Badge>
          </div>
          <StageProgress status={c.status} reached={c.timeline.map((e) => e.status)} />
          {lastReason && <p className="text-sm text-ink-muted">{REASON_TEXT[lastReason]}</p>}
          <ApplicationActions applicationId={c.id} actions={c.nextActions} as="SCHOOL" />
          <p className="text-xs text-ink-subtle">Applied {formatDate(c.appliedAt)} for <Link href={`/school/jobs/${c.job.id}`} className="font-bold text-brand hover:underline">{c.job.title}</Link></p>
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="text-lg font-extrabold text-brand-900">Contact</h2>
          <div><MessageButton applicationId={c.id} label="Message teacher" /></div>
          {c.contactPhone
            ? <a href={`tel:${c.contactPhone}`} className="text-lg font-bold text-brand">{c.contactPhone}</a>
            : <p className="text-sm text-ink-muted">Their phone number appears once you invite them to interview.</p>}
        </Card>
        <InterviewCard applicationId={c.id} as="SCHOOL" />
        <NotesPanel applicationId={c.id} initial={c.notes} />
      </aside>
    </div>
  );
}
