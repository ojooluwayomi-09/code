import { APPLICATION_PIPELINE, type ApplicationStatus } from '@r2t/contracts';
import { cx } from '@r2t/ui';
import { statusLabel } from '../labels';

/** Applied → Viewed → … → Hired, with the current stage highlighted. Ended applications show where they stopped. */
export function StageProgress({ status, reached }: { status: ApplicationStatus; reached: ApplicationStatus[] }) {
  const ended = status === 'REJECTED' || status === 'WITHDRAWN';
  const furthest = Math.max(...reached.map((s) => APPLICATION_PIPELINE.indexOf(s)));
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-xs font-bold" aria-label="Application progress">
      {APPLICATION_PIPELINE.map((stage, i) => {
        const done = i <= furthest;
        const current = !ended && stage === status;
        return (
          <li key={stage} className="flex items-center gap-1">
            <span
              aria-current={current ? 'step' : undefined}
              className={cx('rounded-full px-2.5 py-1', current ? 'bg-brand text-white' : done ? 'bg-brand/10 text-brand' : 'bg-canvas text-ink-subtle')}
            >
              {statusLabel(stage)}
            </span>
            {i < APPLICATION_PIPELINE.length - 1 && <span aria-hidden className="text-ink-subtle">›</span>}
          </li>
        );
      })}
      {ended && <li className="ml-1 rounded-full bg-canvas px-2.5 py-1 text-ink-muted">{statusLabel(status)}</li>}
    </ol>
  );
}
