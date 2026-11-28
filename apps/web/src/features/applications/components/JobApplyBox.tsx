import 'server-only';
import Link from 'next/link';
import type { SessionUser } from '@r2t/contracts';
import { Badge, buttonClasses } from '@r2t/ui';
import { formatDate } from '@/shared/lib/format';
import { getMyApplications } from '../server/get-applications';
import { STATUS_TONE, statusLabel } from '../labels';
import { ApplyPanel } from './ApplyPanel';

/**
 * The "apply" area on a public job page, for whoever is looking:
 * signed-out visitors, teachers (apply, or see their status), and school accounts.
 */
export async function JobApplyBox({ jobSlug, accepting, session }: { jobSlug: string; accepting: boolean; session: SessionUser | null }) {
  const isTeacher = session?.roles.includes('TEACHER') ?? false;
  const mine = isTeacher ? (await getMyApplications()).find((a) => a.job.slug === jobSlug) : undefined;

  if (mine) {
    return (
      <div className="flex flex-col gap-2 rounded-control bg-canvas px-4 py-3">
        <p className="text-sm text-ink">You applied on {formatDate(mine.appliedAt)}. <Badge tone={STATUS_TONE[mine.status]}>{statusLabel(mine.status)}</Badge></p>
        <div><Link href="/teacher/applications" className="text-sm font-bold text-brand hover:underline">Track your applications →</Link></div>
      </div>
    );
  }
  if (!accepting) {
    return <p className="rounded-control bg-canvas px-4 py-3 text-sm font-bold text-ink-muted">This job is no longer accepting applications.</p>;
  }
  if (isTeacher) return <ApplyPanel jobSlug={jobSlug} />;
  if (session) {
    return <p className="text-sm text-ink-muted">Teachers apply with their Ready 2 Teach profile. To apply yourself, add the Teacher role in your <Link href="/account" className="font-bold text-brand underline">account</Link>.</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      <div><Link href="/sign-in" className={buttonClasses('accent')}>Sign in to apply</Link></div>
      <p className="text-xs text-ink-muted">New here? Signing in with your phone number creates your free teacher profile.</p>
    </div>
  );
}
