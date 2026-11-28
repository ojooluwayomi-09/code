import type { MatchReason } from '@r2t/contracts';
import type { Curriculum } from '@r2t/contracts';
import { curriculumLabel, subjectName } from '@/shared/lib/format';

const text = (r: MatchReason): string => {
  switch (r.kind) {
    case 'SUBJECT': return `Teaches ${subjectName(r.subjectCode)}`;
    case 'EXPERIENCE': return `${r.years} yr${r.years === 1 ? '' : 's'}`;
    case 'DISTANCE': return r.km === 0 ? 'Same LGA' : `About ${r.km} km away`;
    case 'BUDGET_FIT': return 'Fits budget';
    case 'CURRICULUM': return `${curriculumLabel(r.curriculum as Curriculum)} curriculum`;
    case 'VERIFIED': return '✓ Verified';
  }
};

/** "Teaches Mathematics • 6 yrs • About 4 km away • Fits budget" as chips. */
export function MatchReasons({ reasons }: { reasons: MatchReason[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Why this is a match">
      {reasons.map((r, i) => (
        <li key={i} className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-bold text-brand">{text(r)}</li>
      ))}
    </ul>
  );
}
