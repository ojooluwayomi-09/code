'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { verificationRoutes, withParams } from '@r2t/contracts';
import { Alert, Button, TextArea } from '@r2t/ui';
import { api } from '@/shared/api/browser';

/** Approve, or reject with a reason the teacher/school will see. Used for both teacher documents and schools. */
export function DecisionForm({ kind, id }: { kind: 'check' | 'school'; id: string }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: 'APPROVE' | 'REJECT') {
    if (decision === 'REJECT' && reason.trim().length < 5) { setError('Write a short reason so they know what to fix.'); return; }
    setError(null);
    setBusy(decision);
    try {
      const body = decision === 'APPROVE' ? { decision } : { decision, reason: reason.trim() };
      if (kind === 'check') await api.call(withParams(verificationRoutes.decideCheck, { checkId: id }), body);
      else await api.call(withParams(verificationRoutes.decideSchool, { schoolId: id }), body);
      router.push('/admin/verification');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the decision.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button type="button" variant="accent" loading={busy === 'APPROVE'} disabled={busy !== null} onClick={() => decide('APPROVE')}>Approve</Button>
      <TextArea label="Reason, if not approving" hint="They'll see this. E.g. “The name on the certificate is cut off.”" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button type="button" variant="outline" loading={busy === 'REJECT'} disabled={busy !== null} onClick={() => decide('REJECT')}>Don&apos;t approve</Button>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
