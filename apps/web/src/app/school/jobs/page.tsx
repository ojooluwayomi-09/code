import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { buttonClasses } from '@r2t/ui';
import { requireSession } from '@/features/auth/server';
import { SchoolJobList } from '@/features/jobs';
import { getSchoolJobViews } from '@/features/analytics/server';
import { getApplicationCounts } from '@/features/applications/server';
import { getSchoolJobs } from '@/features/jobs/server';
import { getMyPrimarySchool } from '@/features/school-account/server';

export const metadata: Metadata = { title: 'Jobs' };

export default async function SchoolJobsPage() {
  await requireSession({ role: 'SCHOOL_MEMBER' });
  const school = await getMyPrimarySchool();
  if (!school) redirect('/school/dashboard');
  const [jobs, counts, views] = await Promise.all([getSchoolJobs(school.id), getApplicationCounts(school.id), getSchoolJobViews(school.id)]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/school/dashboard" className="text-sm font-bold text-brand hover:underline">← Dashboard</Link>
          <h1 className="text-2xl font-extrabold text-brand-900">Jobs at {school.name}</h1>
        </div>
        {jobs.length > 0 && <Link href="/school/jobs/new" className={buttonClasses('accent', 'px-5 py-2.5')}>Post a job</Link>}
      </div>
      <SchoolJobList jobs={jobs} counts={counts} views={views} />
    </div>
  );
}
