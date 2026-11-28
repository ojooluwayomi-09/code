'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import { GOOGLE_SIGN_IN_PATH, SignInSchema, SignUpSchema, identityRoutes } from '@r2t/contracts';
import { Alert, Button, Card, Field } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { homeFor } from '@/shared/auth/home-for';

/** Sign in or create an account: Google, or email + password. The phone is verified later (before applying/publishing). */
export function AuthForm({ googleEnabled, initialMode = 'signin', notice }: { googleEnabled: boolean; initialMode?: 'signin' | 'signup'; notice?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(notice ?? null);
  const [busy, setBusy] = useState(false);
  const signup = mode === 'signup';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const check = signup ? SignUpSchema.safeParse({ email, password, acceptTerms }) : SignInSchema.safeParse({ email, password });
    if (!check.success) {
      setErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { user } = signup
        ? await api.call(identityRoutes.signUp, { email, password, acceptTerms: true })
        : await api.call(identityRoutes.signIn, { email, password });
      router.replace(homeFor(user.roles));
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.problem.errors) setErrors(Object.fromEntries(err.problem.errors.map((x) => [x.path, x.message])));
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Check your connection.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="w-full max-w-[420px]">
      <h1 className="mb-1 text-2xl font-extrabold text-brand-900">{signup ? 'Create your account' : 'Sign in'}</h1>
      <p className="mb-6 text-sm text-ink-muted">{signup ? 'For teachers and schools. It takes a minute.' : 'Welcome back.'}</p>

      {googleEnabled && (
        <>
          <a href={GOOGLE_SIGN_IN_PATH} className="flex w-full items-center justify-center gap-3 rounded-control border-2 border-line bg-surface px-4 py-3 font-bold text-ink hover:border-brand">
            <svg aria-hidden width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Continue with Google
          </a>
          <div className="my-5 flex items-center gap-3 text-xs text-ink-subtle"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></div>
        </>
      )}

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <Field
          label="Password" type="password" autoComplete={signup ? 'new-password' : 'current-password'}
          hint={signup ? 'At least 8 characters.' : undefined} value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password}
        />
        {!signup && <Link href="/forgot-password" className="-mt-2 self-end text-sm font-bold text-brand hover:underline">Forgot password?</Link>}
        {signup && (
          <label className="flex items-start gap-3 rounded-control bg-accent-50 p-4 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
            <span>
              I agree to the <a className="font-bold text-brand underline" href="/terms">Terms</a> and <a className="font-bold text-brand underline" href="/privacy">Privacy Policy</a>,
              including teacher profiles being publicly visible (I can turn this off any time).
              {errors.acceptTerms && <span className="mt-1 block font-bold text-danger">{errors.acceptTerms}</span>}
            </span>
          </label>
        )}
        {error && <Alert>{error}</Alert>}
        <Button type="submit" loading={busy} fullWidth>{signup ? 'Create account' : 'Sign in'}</Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        {signup ? 'Already have an account? ' : 'New to Ready 2 Teach? '}
        <button type="button" className="font-bold text-brand hover:underline" onClick={() => { setMode(signup ? 'signin' : 'signup'); setError(null); setErrors({}); }}>
          {signup ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </Card>
  );
}
