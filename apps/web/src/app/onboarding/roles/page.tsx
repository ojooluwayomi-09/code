import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ChooseRoles } from '@/features/auth';
import { getSession } from '@/features/auth/server';

export const metadata: Metadata = { title: 'Get started', robots: { index: false } };

export default async function ChooseRolesPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const user = await getSession();
  if (!user) redirect('/sign-in');
  if (user.needsTermsConsent) redirect('/onboarding/terms');
  const { as } = await searchParams;
  const preselect = as === 'teacher' ? 'TEACHER' : as === 'school' ? 'SCHOOL_MEMBER' : undefined;
  return <ChooseRoles preselect={preselect} />;
}
