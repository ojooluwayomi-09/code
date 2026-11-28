import Link from 'next/link';
import { Card, buttonClasses } from '@r2t/ui';
import { requireSession } from '@/features/auth/server';
import { SchoolForm, SchoolOverview, VerificationCard } from '@/features/school-account';
import { getMyPrimarySchool } from '@/features/school-account/server';
import { UpcomingInterviews } from '@/features/scheduling';
import { getUpcomingInterviews } from '@/features/scheduling/server';

export default async function SchoolDashboardPage() {
  await requireSession({ role: 'SCHOOL_MEMBER' });
  const school = await getMyPrimarySchool();

  if (!school) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Set up your school</h1>
          <p className="text-ink-muted">Teachers see this when they look at your jobs. You can edit it any time.</p>
        </div>
        <SchoolForm />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <SchoolOverview school={school} />
      <UpcomingInterviews items={await getUpcomingInterviews()} />
      <VerificationCard school={school} />
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold text-brand-900">Hiring</h2>
        <p className="text-ink-muted">Post a job in about two minutes. We show typical pay as you go, and every job gets a shareable page.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/school/jobs/new" className={buttonClasses('accent', 'px-5 py-2.5')}>Post a job</Link>
          <Link href="/school/jobs" className={buttonClasses('outline', 'px-5 py-2.5')}>Manage jobs</Link>
        </div>
      </Card>
    </div>
  );
}
