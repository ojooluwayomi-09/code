'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { ErrorCode, applicationRoutes } from '@r2t/contracts';
import { Alert, Button, TextArea } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { isVerificationRequired } from '@/shared/auth/verification-error';

/** Apply with the teacher's profile, plus an optional short note to the school. */
export function ApplyPanel({ jobSlug }: { jobSlug: string }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; fixes?: string[]; profileLink?: boolean; verifyLink?: boolean } | null>(null);

  async function apply() {
    setError(null);
    setBusy(true);
    try {
      await api.call(applicationRoutes.apply, { jobSlug, coverNote: note.trim() || undefined });
      router.refresh();
    } catch (err) {
      if (isVerificationRequired(err)) {
        setError({ message: 'Verify your account before applying: confirm your email and phone number.', verifyLink: true });
      } else if (err instanceof ApiError && err.code === ErrorCode.PROFILE_INCOMPLETE) {
        setError({ message: err.message, fixes: err.problem.errors?.map((e) => e.message), profileLink: true });
      } else {
        setError({ message: err instanceof ApiError ? err.message : 'Could not apply. Check your connection and try again.' });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <TextArea
        label="Note to the school (optional)"
        hint="Why you're a good fit, in a sentence or two. Your full profile is sent with your application."
        maxLength={1000}
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {error && (
        <Alert>
          <p>{error.message}</p>
          {error.fixes && <ul className="mt-1 list-disc pl-5">{error.fixes.map((f) => <li key={f}>{f}</li>)}</ul>}
          {error.profileLink && <Link href="/teacher/profile" className="mt-1 inline-block font-bold underline">Go to your profile</Link>}
          {error.verifyLink && <Link href="/account/verify" className="mt-1 inline-block font-bold underline">Verify now</Link>}
        </Alert>
      )}
      <div><Button type="button" variant="accent" loading={busy} onClick={apply}>Apply now</Button></div>
    </div>
  );
}
