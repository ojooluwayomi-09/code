import type { PublicTeacherProfile } from '@r2t/contracts';
import { Badge, Card } from '@r2t/ui';
import { curriculumLabel, EDUCATION_LABELS, levelLabel, stateName, subjectName } from '@/shared/lib/format';
import { VideoIntro } from './VideoIntro';

const BADGE = {
  NEW: null,
  VERIFIED: { tone: 'brand', label: '✓ Verified teacher', note: 'TRCN & documents reviewed' },
  TOP_RATED: { tone: 'accent', label: '★ Top rated', note: 'Verified, and highly rated by schools' },
} as const;

/** The teacher's public storefront. Shows only fields in PublicTeacherProfile (no pay, commute or exact location). */
export function PublicProfileView({ profile: p }: { profile: PublicTeacherProfile }) {
  const badge = BADGE[p.badgeTier];
  const initials = p.fullName.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <article className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {p.photoUrl ? (
          // Plain <img>: storage host differs per environment.
          <img src={p.photoUrl} alt={`Photo of ${p.fullName}`} width={96} height={96} className="h-24 w-24 shrink-0 rounded-full object-cover" />
        ) : (
          <div aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-accent-50 text-2xl font-extrabold text-accent-700">{initials}</div>
        )}
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] leading-tight font-extrabold text-brand-900">{p.fullName}</h1>
          {p.headline && <p className="text-lg text-ink">{p.headline}</p>}
          <p className="text-sm text-ink-muted">
            {[p.area && `${p.area.lga}, ${stateName(p.area.stateCode)}`, p.yearsExperience !== null && `${p.yearsExperience} yrs experience`, p.educationLevel && EDUCATION_LABELS[p.educationLevel]]
              .filter(Boolean)
              .join(' • ')}
          </p>
          {badge && <div className="flex items-center gap-2"><Badge tone={badge.tone}>{badge.label}</Badge><span className="text-xs text-ink-muted">{badge.note}</span></div>}
        </div>
      </Card>

      {p.videoUrl ? (
        // preload="none": nothing downloads until the visitor presses play (saves mobile data).
        <video src={p.videoUrl} controls preload="none" aria-label={`${p.fullName}'s video introduction`} className="aspect-video w-full rounded-card bg-brand-900" />
      ) : (
        p.videoEmbedUrl && <VideoIntro url={p.videoEmbedUrl} name={p.fullName} />
      )}

      {p.bio && (
        <Card>
          <h2 className="mb-2 text-lg font-extrabold text-brand-900">About</h2>
          <p className="whitespace-pre-line leading-relaxed text-ink">{p.bio}</p>
        </Card>
      )}

      {(p.subjects.length > 0 || p.curricula.length > 0) && (
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-extrabold text-brand-900">Teaches</h2>
          <ul className="flex flex-col gap-3">
            {p.subjects.map((s) => (
              <li key={s.subjectCode} className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-ink">{subjectName(s.subjectCode)}</span>
                {s.levels.map((l) => <Badge key={l}>{levelLabel(l)}</Badge>)}
                {s.yearsExperience !== undefined && <span className="text-sm text-ink-muted">{s.yearsExperience} yrs</span>}
              </li>
            ))}
          </ul>
          {p.curricula.length > 0 && (
            <p className="text-sm text-ink-muted">Curricula: <span className="font-bold text-ink">{p.curricula.map(curriculumLabel).join(', ')}</span></p>
          )}
        </Card>
      )}
    </article>
  );
}
