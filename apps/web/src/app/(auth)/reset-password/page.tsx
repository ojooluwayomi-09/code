import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetPasswordForm } from '@/features/auth';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <p className="text-ink">This link is incomplete. <Link href="/forgot-password" className="font-bold text-brand underline">Request a new one</Link>.</p>;
  return <ResetPasswordForm token={token} />;
}
