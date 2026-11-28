import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireSession } from '@/features/auth/server';
import { JobWizard } from '@/features/jobs';
import { getMyPrimarySchool } from '@/features/school-account/server';

export const metadata: Metadata = { title: 'Post a job' };

export default async function NewJobPage() {
  await requireSession({ role: 'SCHOOL_MEMBER' });
  const school = await getMyPrimarySchool();
  if (!school) redirect('/school/dashboard');
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/school/jobs" className="text-sm font-bold text-brand hover:underline">← Jobs</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">Post a job</h1>
      </div>
      <JobWizard school={school} />
    </div>
  );
}
