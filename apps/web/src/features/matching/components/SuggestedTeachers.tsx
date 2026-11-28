import Link from 'next/link';
import type { SuggestedTeacher } from '@r2t/contracts';
import { Card } from '@r2t/ui';
import { MatchReasons } from './MatchReasons';

/** Teachers with public profiles who fit the job and haven't applied yet. */
export function SuggestedTeachers({ teachers }: { teachers: SuggestedTeacher[] }) {
  if (teachers.length === 0) {
    return <Card className="text-sm text-ink-muted">No other teachers match this job yet. As more teachers join in your area, they'll appear here.</Card>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {teachers.map(({ teacher: t, reasons }) => {
        const initials = t.fullName.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
        return (
          <li key={t.slug}>
            <Card className="flex items-start gap-4">
              {t.photoUrl
                ? <img src={t.photoUrl} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-full object-cover" />
                : <div aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-50 font-extrabold text-accent-700">{initials}</div>}
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Link href={`/t/${t.slug}`} className="text-lg font-extrabold text-brand-900 hover:underline">{t.fullName}</Link>
                {t.headline && <p className="truncate text-sm text-ink">{t.headline}</p>}
                <MatchReasons reasons={reasons} />
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
