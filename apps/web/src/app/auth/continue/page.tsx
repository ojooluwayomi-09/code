import { redirect } from 'next/navigation';
import { getSession } from '@/features/auth/server';
import { homeFor } from '@/shared/auth/home-for';

/** Where Google sign-in lands: terms first for brand-new accounts, then the right home. */
export default async function AuthContinuePage() {
  const user = await getSession();
  if (!user) redirect('/sign-in?error=google');
  if (user.needsTermsConsent) redirect('/onboarding/terms');
  redirect(homeFor(user.roles));
}
