import type { ReactNode } from 'react';
import { cx } from '../cx';

export function Alert({ tone = 'danger', children }: { tone?: 'danger' | 'info'; children: ReactNode }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cx('rounded-control px-4 py-3 text-sm', tone === 'danger' ? 'bg-danger/10 text-danger' : 'bg-accent-50 text-ink')}
    >
      {children}
    </div>
  );
}
