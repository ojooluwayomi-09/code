import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@r2t/ui';
import { SignOutButton } from '@/features/auth';
import { requireSession } from '@/features/auth/server';
import { AlertSettings } from '@/features/notifications';
import { getAlertPreferences } from '@/features/notifications/server';

export const metadata: Metadata = { title: 'Your account', robots: { index: false } };

export default async function AccountPage() {
  const user = await requireSession();
  const prefs = await getAlertPreferences();
  return (
    <div className="mx-auto max-w-[720px] px-4 py-10">
      <Card>
        <h1 className="mb-2 text-2xl font-extrabold text-brand-900">Your account</h1>
        <p className="mb-2 text-ink-muted">{user.email}{user.phone ? ` · ${user.phone}` : ''} · {user.roles.join(', ').toLowerCase()}</p>
        <p className="mb-6 text-sm">{user.emailVerified && user.phoneVerified ? <span className="font-bold text-success">✓ Verified account</span> : <Link href="/account/verify" className="font-bold text-brand underline">Verify your email and phone</Link>}</p>
        <div className="mb-6 flex flex-wrap gap-4 text-sm font-bold">
          {user.roles.includes('TEACHER') && <Link href="/teacher/dashboard" className="text-brand hover:underline">Teacher dashboard</Link>}
          {user.roles.includes('SCHOOL_MEMBER') && <Link href="/school/dashboard" className="text-brand hover:underline">School dashboard</Link>}
          {user.roles.includes('ADMIN') && <Link href="/admin" className="text-brand hover:underline">Admin: review queue</Link>}
        </div>
        <SignOutButton />
      </Card>
      <div className="mt-6"><AlertSettings email={user.email} emailVerified={user.emailVerified} phone={user.phone} prefs={prefs} /></div>
    </div>
  );
}
