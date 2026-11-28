import Link from 'next/link';
import type { School } from '@r2t/contracts';
import { Card, buttonClasses } from '@r2t/ui';
import { curriculumLabel, levelLabel, stateName } from '@/shared/lib/format';

export function SchoolOverview({ school: s }: { school: School }) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">{s.name}</h1>
          <p className="text-sm text-ink-muted">{s.addressLine}, {s.location.lga}, {stateName(s.location.stateCode)}</p>
        </div>
        {s.myRole !== 'RECRUITER' && <Link href="/school/profile" className={buttonClasses('outline', 'px-4 py-2 text-sm')}>Edit details</Link>}
      </div>
      <p className="text-sm text-ink-muted">
        {s.levels.map(levelLabel).join(' • ')} · {s.curricula.map(curriculumLabel).join(', ')}
      </p>
      <p className="text-xs font-bold uppercase tracking-[1.5px] text-ink-subtle">Your role: {s.myRole.toLowerCase()}</p>
    </Card>
  );
}
