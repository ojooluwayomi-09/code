import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SignOutButton } from '@/features/auth';
import { requireSession } from '@/features/auth/server';
import { MessagesLink } from '@/features/messaging/server';
import { NotificationBell } from '@/features/notifications/server';
import { VerifyBanner } from '@/shared/auth/VerifyBanner';

export const metadata: Metadata = { robots: { index: false } };

export default async function Layout({ children }: { children: ReactNode }) {
  const user = await requireSession({ role: 'SCHOOL_MEMBER' });
  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <p className="text-sm font-bold uppercase tracking-[2px] text-accent-700">Ready 2 Teach</p>
        <div className="flex items-center gap-2">
          <MessagesLink />
          <NotificationBell />
          <SignOutButton />
        </div>
      </div>
      <VerifyBanner user={user} action="publish jobs" />
      {children}
    </div>
  );
}
