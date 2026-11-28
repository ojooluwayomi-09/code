'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import { ErrorCode, moderationRoutes, REPORT_DETAILS_MAX, REPORT_REASON_LABELS, ReportReasonSchema, type ReportReason, type ReportTargetType } from '@r2t/contracts';
import { Alert, Button, TextArea, cx } from '@r2t/ui';
import { api } from '@/shared/api/browser';

const WHAT: Record<ReportTargetType, string> = { TEACHER: 'this profile', JOB: 'this job', MESSAGE: 'this message' };

type Done = 'sent' | 'already';

/**
 * A quiet "Report" link that opens a short form: why, and optionally what happened.
 * Works for signed-out visitors too (they're asked to sign in). Needs a verified account to send.
 */
export function ReportButton({ targetType, target, className }: { targetType: ReportTargetType; target: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<{ text: string; link?: { href: string; label: string } } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!reason) { setError({ text: 'Choose a reason.' }); return; }
    if (reason === 'OTHER' && details.trim().length < 10) { setError({ text: 'Tell us what happened (at least 10 characters).' }); return; }
    setBusy(true);
    setError(null);
    try {
      await api.call(moderationRoutes.report, { targetType, target, reason, details: details.trim() || undefined });
      setDone('sent');
    } catch (err) {
      if (err instanceof ApiError && err.code === ErrorCode.ALREADY_REPORTED) setDone('already');
      else if (err instanceof ApiError && err.status === 401) setError({ text: 'Sign in to send a report.', link: { href: '/sign-in', label: 'Sign in' } });
      else if (err instanceof ApiError && err.code === ErrorCode.VERIFICATION_REQUIRED) {
        setError({ text: 'To keep reports trustworthy, confirm your email and verify your phone first.', link: { href: '/account/verify', label: 'Verify my account' } });
      } else setError({ text: err instanceof ApiError ? err.message : 'Not sent. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className={cx('text-xs text-ink-muted', className)}>
        {done === 'sent' ? 'Thanks for telling us. Our team will review it. ' : "You've already reported this. Our team will review it. "}
        If someone is in danger, call 112.
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cx('text-xs font-bold text-ink-subtle hover:text-danger hover:underline', className)}>
        Report
      </button>
    );
  }

  return (
    <form onSubmit={submit} className={cx('flex w-full max-w-md flex-col gap-3 rounded-card border-2 border-line bg-surface p-4 text-left', className)} noValidate>
      <p className="text-sm font-extrabold text-brand-900">Report {WHAT[targetType]}</p>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-xs text-ink-muted">What&apos;s wrong? The person won&apos;t see who reported them.</legend>
        {ReportReasonSchema.options.map((r) => (
          <label key={r} className="flex items-center gap-2 text-sm text-ink">
            <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-brand" />
            {REPORT_REASON_LABELS[r]}
          </label>
        ))}
      </fieldset>
      <TextArea
        label={reason === 'OTHER' ? 'What happened?' : 'Anything else we should know? (optional)'}
        rows={3} maxLength={REPORT_DETAILS_MAX} value={details} onChange={(e) => setDetails(e.target.value)}
      />
      {error && (
        <Alert>
          {error.text} {error.link && <Link href={error.link.href} className="font-bold underline">{error.link.label}</Link>}
        </Alert>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" className="px-4 py-2 text-sm" onClick={() => { setOpen(false); setError(null); }}>Cancel</Button>
        <Button type="submit" className="px-4 py-2 text-sm" loading={busy}>Send report</Button>
      </div>
    </form>
  );
}
