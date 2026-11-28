'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { moderationRoutes, withParams, type DecisionAction, type ReportTargetType } from '@r2t/contracts';
import { Alert, Button, TextArea } from '@r2t/ui';
import { api } from '@/shared/api/browser';

const ACCOUNT: Record<ReportTargetType, string> = { TEACHER: "the teacher's account", JOB: "the school's owner accounts (and hide all its jobs)", MESSAGE: "the sender's account" };

const BUTTONS: Record<DecisionAction, { label: (t: ReportTargetType) => string; variant: 'primary' | 'accent' | 'outline'; confirm?: (t: ReportTargetType) => string }> = {
  DISMISS: { label: () => 'Dismiss: nothing wrong', variant: 'outline' },
  HIDE: { label: () => 'Hide it', variant: 'primary' },
  SUSPEND: {
    label: (t) => (t === 'JOB' ? 'Hide and suspend the school' : 'Hide and suspend the account'),
    variant: 'primary',
    confirm: (t) => `Suspend ${ACCOUNT[t]}? They'll be signed out at once and can't sign in until reinstated.`,
  },
  RESTORE: { label: () => 'Show it again', variant: 'outline' },
  REINSTATE: { label: () => 'Reinstate the account', variant: 'outline', confirm: () => 'Lift the suspension? They can sign in again straight away.' },
};

/** The review team's decision on a case. Only the decisions that apply right now are offered. */
export function CaseDecisionForm({ targetType, targetId, allowed }: { targetType: ReportTargetType; targetId: string; allowed: DecisionAction[] }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<DecisionAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: DecisionAction) {
    if (note.trim().length < 3) { setError('Add a short note for the record first.'); return; }
    const confirm = BUTTONS[action].confirm;
    if (confirm && !window.confirm(confirm(targetType))) return;
    setError(null);
    setBusy(action);
    try {
      await api.call(withParams(moderationRoutes.decide, { targetType: targetType.toLowerCase(), targetId }), { action, note: note.trim() });
      setNote('');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the decision.');
    } finally {
      setBusy(null);
    }
  }

  if (!allowed.length) return <p className="text-sm text-ink-muted">Nothing to decide right now.</p>;
  return (
    <div className="flex flex-col gap-3">
      <TextArea label="Note for the record" hint="Kept in the case history. Never shown to the person reported or the reporters." rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      {allowed.map((a) => (
        <Button key={a} type="button" variant={BUTTONS[a].variant} loading={busy === a} disabled={busy !== null} onClick={() => decide(a)}>
          {BUTTONS[a].label(targetType)}
        </Button>
      ))}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
