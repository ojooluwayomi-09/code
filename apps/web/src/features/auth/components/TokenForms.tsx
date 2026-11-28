'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import { PasswordSchema, identityRoutes } from '@r2t/contracts';
import { Alert, Button, Card, Field } from '@r2t/ui';
import { api } from '@/shared/api/browser';

const fail = (err: unknown) => (err instanceof ApiError ? err.message : 'Could not reach the server. Check your connection.');

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await api.call(identityRoutes.forgotPassword, { email }); setSent(true); } catch (err) { setError(fail(err)); } finally { setBusy(false); }
  }

  return (
    <Card className="w-full max-w-[420px]">
      <h1 className="mb-2 text-2xl font-extrabold text-brand-900">Reset your password</h1>
      {sent ? (
        <p className="text-ink">If an account exists for <span className="font-bold">{email}</span>, we&apos;ve emailed a link to choose a new password. It works for 1 hour.</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <p className="text-sm text-ink-muted">Enter your account email and we&apos;ll send you a link.</p>
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" loading={busy} fullWidth>Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link href="/sign-in" className="font-bold text-brand hover:underline">Back to sign in</Link></p>
    </Card>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const check = PasswordSchema.safeParse(password);
    if (!check.success) { setError(check.error.issues[0]!.message); return; }
    setBusy(true);
    setError(null);
    try { await api.call(identityRoutes.resetPassword, { token, password }); setDone(true); } catch (err) { setError(fail(err)); } finally { setBusy(false); }
  }

  return (
    <Card className="w-full max-w-[420px]">
      <h1 className="mb-2 text-2xl font-extrabold text-brand-900">Choose a new password</h1>
      {done ? (
        <div className="flex flex-col gap-3">
          <p className="text-ink">Your password has been changed, and you&apos;ve been signed out on all devices.</p>
          <Link href="/sign-in" className="font-bold text-brand underline">Sign in with your new password</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="New password" type="password" autoComplete="new-password" hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <Alert>{error} <Link href="/forgot-password" className="font-bold underline">Request a new link</Link></Alert>}
          <Button type="submit" loading={busy} fullWidth>Save new password</Button>
        </form>
      )}
    </Card>
  );
}

/** Confirms the email as soon as the page opens (the token comes from the emailed link). */
export function VerifyEmail({ token }: { token: string }) {
  const [state, setState] = useState<'working' | 'done' | 'failed'>('working');
  const [error, setError] = useState<string | null>(null);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    api.call(identityRoutes.verifyEmail, { token }).then(() => setState('done')).catch((err: unknown) => { setError(fail(err)); setState('failed'); });
  }, [token]);
  return (
    <Card className="w-full max-w-[420px]">
      <h1 className="mb-2 text-2xl font-extrabold text-brand-900">Confirm your email</h1>
      {state === 'working' && <p className="text-ink-muted">Confirming…</p>}
      {state === 'done' && <div className="flex flex-col gap-3"><p className="text-ink">Thanks, your email is confirmed. ✓</p><Link href="/account/verify" className="font-bold text-brand underline">Continue</Link></div>}
      {state === 'failed' && <div className="flex flex-col gap-3"><Alert>{error}</Alert><Link href="/account/verify" className="font-bold text-brand underline">Send a new link</Link></div>}
    </Card>
  );
}

/** For new Google accounts: agree to the terms before continuing. */
export function AcceptTerms() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function accept() {
    setBusy(true);
    try { await api.call(identityRoutes.acceptTerms); window.location.href = '/auth/continue'; } catch (err) { setError(fail(err)); setBusy(false); }
  }
  return (
    <Card className="w-full max-w-[420px]">
      <h1 className="mb-2 text-2xl font-extrabold text-brand-900">One last step</h1>
      <p className="mb-4 text-ink">
        Please agree to the <a className="font-bold text-brand underline" href="/terms">Terms</a> and <a className="font-bold text-brand underline" href="/privacy">Privacy Policy</a>,
        including teacher profiles being publicly visible (you can turn this off any time).
      </p>
      {error && <Alert>{error}</Alert>}
      <Button type="button" loading={busy} fullWidth onClick={accept}>I agree, continue</Button>
    </Card>
  );
}
