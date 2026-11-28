import type { Metadata } from 'next';
import Link from 'next/link';
import { VerifyAccount } from '@/features/auth';
import { requireSession } from '@/features/auth/server';
import { homeFor } from '@/shared/auth/home-for';

export const metadata: Metadata = { title: 'Verify your account', robots: { index: false } };

export default async function VerifyAccountPage() {
  const user = await requireSession();
  return (
    <div className="mx-auto flex max-w-[620px] flex-col gap-6 px-4 py-10">
      <div>
        <Link href={homeFor(user.roles)} className="text-sm font-bold text-brand hover:underline">← Back</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">Verify your account</h1>
        <p className="text-ink-muted">To apply for jobs or publish one, confirm your email and verify your phone number. It keeps fake accounts off Ready 2 Teach.</p>
      </div>
      <VerifyAccount user={user} />
    </div>
  );
}
