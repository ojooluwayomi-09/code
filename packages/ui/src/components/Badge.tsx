import type { ReactNode } from 'react';
import { cx } from '../cx';

type Tone = 'neutral' | 'brand' | 'accent' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-canvas text-ink-muted border-line',
  brand: 'bg-brand/10 text-brand border-brand/20',
  accent: 'bg-accent-50 text-accent-700 border-accent/30',
  success: 'bg-success/10 text-success border-success/20',
  warning: 'bg-accent-50 text-accent-700 border-accent/30',
  danger: 'bg-danger/10 text-danger border-danger/20',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold', TONES[tone])}>{children}</span>;
}
