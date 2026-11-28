'use client';

import { useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import { notificationRoutes, type NotificationPreferences } from '@r2t/contracts';
import Link from 'next/link';
import { Alert, Button, Card } from '@r2t/ui';
import { api } from '@/shared/api/browser';

/** The email/SMS switches. Alerts go to the account's confirmed email and verified phone. In-app alerts are always on. */
export function AlertSettings({ email, emailVerified, phone, prefs: initial }: { email: string | null; emailVerified: boolean; phone: string | null; prefs: NotificationPreferences }) {
  const [prefs, setPrefs] = useState(initial);
  const [msg, setMsg] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.call(notificationRoutes.setPreferences, prefs);
      setMsg({ tone: 'info', text: 'Saved.' });
    } catch (err) {
      setMsg({ tone: 'danger', text: err instanceof ApiError ? (err.fieldError('email') ?? err.message) : 'Could not save. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  const toggle = (key: keyof NotificationPreferences, label: string, hint: string) => (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={prefs[key]} onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })} />
      <span><span className="font-bold text-ink">{label}</span> <span className="text-ink-muted">{hint}</span></span>
    </label>
  );

  return (
    <Card>
      <form onSubmit={save} className="flex flex-col gap-4" noValidate>
        <h2 className="text-lg font-extrabold text-brand-900">Alerts</h2>
        <p className="-mt-2 text-sm text-ink-muted">You always see alerts in the app (the bell). Choose what else you want.</p>
        {toggle('email', 'Email alerts', emailVerified ? `(to ${email})` : '(once your email is confirmed)')}
        {toggle('sms', 'Text messages for important moments', phone ? `(interview invitations, offers and hires, to ${phone})` : '(once your phone is verified)')}
        {(!emailVerified || !phone) && <p className="text-sm"><Link href="/account/verify" className="font-bold text-brand underline">Verify your email and phone</Link></p>}
        {msg && <Alert tone={msg.tone === 'info' ? 'info' : undefined}>{msg.text}</Alert>}
        <div><Button type="submit" loading={busy}>Save</Button></div>
      </form>
    </Card>
  );
}
