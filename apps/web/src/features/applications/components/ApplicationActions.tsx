'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { applicationRoutes, withParams, type ApplicationStatus } from '@r2t/contracts';
import { Alert, Button } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { CONFIRM, SCHOOL_ACTION, TEACHER_ACTION } from '../labels';

/** Buttons for the moves the viewer can make now. `as` picks the wording; the API decides what's allowed. */
export function ApplicationActions({ applicationId, actions, as }: { applicationId: string; actions: ApplicationStatus[]; as: 'TEACHER' | 'SCHOOL' }) {
  const router = useRouter();
  const [busy, setBusy] = useState<ApplicationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const words = as === 'SCHOOL' ? SCHOOL_ACTION : TEACHER_ACTION;
  const shown = actions.filter((a) => words[a]);
  if (shown.length === 0) return null;

  async function move(to: ApplicationStatus) {
    if (CONFIRM[to] && !window.confirm(CONFIRM[to])) return;
    setError(null);
    setBusy(to);
    try {
      await api.call(withParams(applicationRoutes.transition, { applicationId }), { to });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  const negative = (s: ApplicationStatus) => s === 'REJECTED' || s === 'WITHDRAWN';
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {shown.map((to) => (
          <Button key={to} type="button" variant={negative(to) ? 'ghost' : 'accent'} className="px-4 py-2 text-sm" loading={busy === to} disabled={busy !== null} onClick={() => move(to)}>
            {words[to]}
          </Button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
