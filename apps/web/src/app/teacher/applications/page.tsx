import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/features/auth/server';
import { ApplicationTracker } from '@/features/applications';
import { getMyApplications } from '@/features/applications/server';

export const metadata: Metadata = { title: 'My applications' };

export default async function TeacherApplicationsPage() {
  await requireSession({ role: 'TEACHER' });
  const applications = await getMyApplications();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/teacher/dashboard" className="text-sm font-bold text-brand hover:underline">← Dashboard</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">My applications</h1>
        <p className="text-ink-muted">See where each application is. Schools update these as they review candidates.</p>
      </div>
      <ApplicationTracker applications={applications} />
    </div>
  );
}
