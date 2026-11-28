import { Card, ProgressBar } from '@r2t/ui';

interface Props {
  percent: number;
  nextAction: { prompt: string } | null;
}

export function StrengthMeter({ percent, nextAction }: Props) {
  return (
    <Card className="p-5">
      <div className="mb-2 flex items-baseline justify-between">
        <p className="font-bold text-brand-900">Profile strength</p>
        <p className="text-2xl font-extrabold text-brand-900">{percent}%</p>
      </div>
      <ProgressBar percent={percent} label="Profile strength" />
      <p className="mt-3 text-sm text-ink-muted">
        {nextAction ? <>Next: <span className="font-bold text-ink">{nextAction.prompt}</span></> : 'Your profile is complete. Great work!'}
      </p>
    </Card>
  );
}
