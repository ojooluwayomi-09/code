'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { jobRoutes, withParams, type Job, type JobStatus } from '@r2t/contracts';
import { nextJobStatuses } from '@r2t/domain';
import { Alert, Button } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { isVerificationRequired } from '@/shared/auth/verification-error';
import { STATUS_ACTIONS } from '../labels';

const CONFIRM: Partial<Record<JobStatus, string>> = {
  CLOSED: 'Close this job? It will stop accepting applications and leave the jobs board. You can reopen it later.',
  FILLED: 'Mark this job as filled? This is final: the job closes and can no longer be edited.',
};

/** Publish / pause / close / reopen / fill, showing only the moves allowed from the current status. */
export function JobStatusActions({ job }: { job: Job }) {
  const router = useRouter();
  const [busy, setBusy] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const moves = nextJobStatuses(job.status).filter((s): s is Exclude<JobStatus, 'DRAFT'> => s !== 'DRAFT');

  async function move(to: Exclude<JobStatus, 'DRAFT'>) {
    if (CONFIRM[to] && !window.confirm(CONFIRM[to])) return;
    setError(null);
    setBusy(to);
    try {
      await api.call(withParams(jobRoutes.changeStatus, { jobId: job.id }), { status: to });
      router.refresh();
    } catch (err) {
      if (isVerificationRequired(err)) { router.push('/account/verify'); return; }
      setError(err instanceof ApiError ? err.message : 'Could not update the job. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  if (moves.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {moves.map((to) => (
          <Button
            key={to}
            type="button"
            variant={to === 'OPEN' ? 'accent' : 'outline'}
            className="px-4 py-2 text-sm"
            loading={busy === to}
            disabled={busy !== null}
            onClick={() => move(to)}
          >
            {to === 'OPEN' && job.status !== 'DRAFT' ? 'Reopen' : STATUS_ACTIONS[to]}
          </Button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
