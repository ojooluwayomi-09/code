import type { Metadata } from 'next';
import Link from 'next/link';
import { VerifyEmail } from '@/features/auth';

export const metadata: Metadata = { title: 'Confirm email', robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <p className="text-ink">This link is incomplete. <Link href="/account/verify" className="font-bold text-brand underline">Send a new one</Link>.</p>;
  return <VerifyEmail token={token} />;
}
