'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import { OTP_LENGTH, identityRoutes, normalizeNigerianPhone, type SessionUser } from '@r2t/contracts';
import { Alert, Badge, Button, Card, Field } from '@r2t/ui';
import { api } from '@/shared/api/browser';

/** Where test emails can be read: Mailpit locally, or the online demo's inbox. Unset in real production. */
const TEST_INBOX = process.env.NEXT_PUBLIC_DEMO_INBOX_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8035' : null);

const fail = (err: unknown) => (err instanceof ApiError ? (err.problem.errors?.[0]?.message && err.code === 'VALIDATION_FAILED' ? err.problem.errors[0].message : err.message) : 'Could not reach the server. Check your connection.');

/**
 * Confirm email + verify phone. Both are needed before applying for or publishing a job (decision 17).
 * Development only: the SMS code is shown on screen (no real SMS is sent locally).
 */
export function VerifyAccount({ user }: { user: SessionUser }) {
  return (
    <div className="flex flex-col gap-4">
      <EmailCard user={user} />
      <PhoneCard user={user} />
    </div>
  );
}

function EmailCard({ user }: { user: SessionUser }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function resend() {
    setBusy(true);
    try { await api.call(identityRoutes.resendEmailVerification); setMsg(`We've sent a new link to ${user.email}.`); } catch (err) { setMsg(fail(err)); } finally { setBusy(false); }
  }
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-brand-900">Email</h2>
        {user.emailVerified ? <Badge tone="success">✓ Confirmed</Badge> : <Badge tone="warning">Not confirmed</Badge>}
      </div>
      <p className="text-sm text-ink">{user.email}</p>
      {!user.emailVerified && (
        <>
          <p className="text-sm text-ink-muted">
            Open the link we emailed you.{TEST_INBOX && <> On this test site, emails arrive in the <a href={TEST_INBOX} target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">test inbox (Mailpit)</a>, not your real mailbox.</>}
          </p>
          <div><Button type="button" variant="outline" className="px-4 py-2 text-sm" loading={busy} onClick={resend}>Send a new link</Button></div>
          {msg && <Alert tone="info">{msg}</Alert>}
        </>
      )}
    </Card>
  );
}

function PhoneCard({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [phone, setPhone] = useState(user.phone ?? '');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const normalized = normalizeNigerianPhone(phone);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    if (!normalized) { setError('Enter a valid Nigerian mobile number, e.g. 0803 123 4567'); return; }
    setBusy(true);
    try {
      await api.call(identityRoutes.startPhoneVerification, { phone: normalized });
      setSentTo(normalized);
      setCode('');
      // Test sites send no real texts; the API shows the code instead (it answers 404 when real SMS is on).
      const res = await fetch(`/api/v1/dev/sms/latest?phone=${encodeURIComponent(normalized)}`).catch(() => null);
      setDevCode(res?.ok ? ((await res.json()) as { code: string | null }).code : null);
    } catch (err) { setError(fail(err)); } finally { setBusy(false); }
  }

  async function confirm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.call(identityRoutes.confirmPhone, { phone: sentTo!, code });
      setSentTo(null); setChanging(false); setDevCode(null);
      router.refresh();
    } catch (err) { setError(fail(err)); } finally { setBusy(false); }
  }

  const verified = user.phoneVerified && !changing;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-brand-900">Phone number</h2>
        {user.phoneVerified ? <Badge tone="success">✓ Verified</Badge> : <Badge tone="warning">Not verified</Badge>}
      </div>
      {verified ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-ink">{user.phone}</span>
          <button type="button" className="font-bold text-brand hover:underline" onClick={() => setChanging(true)}>Change number</button>
        </div>
      ) : !sentTo ? (
        <form onSubmit={send} className="flex flex-col gap-3" noValidate>
          <p className="text-sm text-ink-muted">We&apos;ll text you a code. Schools see your number only after inviting you to interview.</p>
          <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div><Button type="submit" loading={busy}>Send code</Button></div>
        </form>
      ) : (
        <form onSubmit={confirm} className="flex flex-col gap-3" noValidate>
          <p className="text-sm text-ink">We sent a {OTP_LENGTH}-digit code to {sentTo}.</p>
          {devCode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border-2 border-dashed border-accent bg-accent-50 px-4 py-3 text-sm">
              <span><span className="font-bold">Test site</span> (no real SMS is sent). Code: <span className="font-mono text-base font-extrabold tracking-[3px]">{devCode}</span></span>
              <button type="button" className="font-bold text-brand underline" onClick={() => setCode(devCode)}>Use this code</button>
            </div>
          )}
          <Field label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={OTP_LENGTH} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" loading={busy} disabled={code.length !== OTP_LENGTH}>Verify</Button>
            <button type="button" className="text-sm font-bold text-brand hover:underline" onClick={() => void send()} disabled={busy}>Resend code</button>
            <button type="button" className="text-sm font-bold text-brand hover:underline" onClick={() => setSentTo(null)}>Change number</button>
          </div>
        </form>
      )}
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}
