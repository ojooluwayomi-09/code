import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AcceptTerms } from '@/features/auth';
import { getSession } from '@/features/auth/server';
import { homeFor } from '@/shared/auth/home-for';

export const metadata: Metadata = { title: 'Terms', robots: { index: false } };

export default async function TermsConsentPage() {
  const user = await getSession();
  if (!user) redirect('/sign-in');
  if (!user.needsTermsConsent) redirect(homeFor(user.roles));
  return <AcceptTerms />;
}
