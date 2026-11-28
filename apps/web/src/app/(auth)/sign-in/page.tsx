import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/features/auth';
import { getAuthProviders, getSession } from '@/features/auth/server';
import { homeFor } from '@/shared/auth/home-for';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

const NOTICES: Record<string, string> = {
  google: "Google sign-in didn't complete. Please try again, or use your email and password.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; mode?: string }> }) {
  // If the API is briefly unreachable, still show the form rather than an error page.
  const [user, providers, sp] = await Promise.all([getSession().catch(() => null), getAuthProviders(), searchParams]);
  if (user) redirect(homeFor(user.roles));
  return <AuthForm googleEnabled={providers.google} initialMode={sp.mode === 'signup' ? 'signup' : 'signin'} notice={sp.error ? NOTICES[sp.error] : undefined} />;
}
