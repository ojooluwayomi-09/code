import { INTERVIEW_MODE_LABELS, type UpcomingInterview } from '@r2t/contracts';
import { Card } from '@r2t/ui';
import { formatInterviewTime } from '../format';

/** Booked interviews still to come (dashboard card). Renders nothing when there are none. */
export function UpcomingInterviews({ items }: { items: UpcomingInterview[] }) {
  if (items.length === 0) return null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-sm font-bold uppercase tracking-[1px] text-ink-muted">Upcoming interviews</h2>
      <ul className="flex flex-col gap-2">
        {items.map((i) => (
          <li key={i.id} className="text-sm">
            <p className="font-extrabold text-brand-900">{formatInterviewTime(i.startsAt)}</p>
            <p className="text-ink">{i.jobTitle} · {i.withName}</p>
            <p className="text-xs text-ink-muted">{INTERVIEW_MODE_LABELS[i.mode]}{i.location ? ` · ${i.location}` : ''}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
