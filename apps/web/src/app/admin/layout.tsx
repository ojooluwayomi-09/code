import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SignOutButton } from '@/features/auth';
import { requireSession } from '@/features/auth/server';
import { NotificationBell } from '@/features/notifications/server';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s · Admin' }, robots: { index: false } };

/** The review team's area. Only accounts with the ADMIN role (granted with `pnpm --filter @r2t/api admin:grant <email or phone>`). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireSession({ role: 'ADMIN' });
  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <p className="text-sm font-bold uppercase tracking-[2px] text-accent-700">Ready 2 Teach · Admin</p>
          <nav className="flex gap-4 text-sm font-bold">
            <Link href="/admin" className="text-brand hover:underline">Home</Link>
            <Link href="/admin/reports" className="text-brand hover:underline">Reports</Link>
            <Link href="/admin/verification" className="text-brand hover:underline">Verification</Link>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <SignOutButton />
        </div>
      </div>
      {children}
    </div>
  );
}
