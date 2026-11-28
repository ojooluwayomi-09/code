import Link from 'next/link';
import { isFullyVerified, type SessionUser } from '@r2t/contracts';

/** Shown until email and phone are verified; those are needed to apply for or publish a job. */
export function VerifyBanner({ user, action }: { user: SessionUser; action: string }) {
  if (isFullyVerified(user)) return null;
  const missing = [!user.emailVerified && 'confirm your email', !user.phoneVerified && 'verify your phone number'].filter(Boolean).join(' and ');
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card border-2 border-accent bg-accent-50 px-4 py-3 text-sm">
      <span className="text-ink">Before you can {action}, please {missing}.</span>
      <Link href="/account/verify" className="font-bold text-brand underline">Verify now</Link>
    </div>
  );
}
