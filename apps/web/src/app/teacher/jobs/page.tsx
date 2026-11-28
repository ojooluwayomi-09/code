import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/features/auth/server';
import { JobsForYou } from '@/features/matching';
import { getJobsForMe } from '@/features/matching/server';

export const metadata: Metadata = { title: 'Jobs for you' };

export default async function JobsForYouPage() {
  await requireSession({ role: 'TEACHER' });
  const data = await getJobsForMe();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/teacher/dashboard" className="text-sm font-bold text-brand hover:underline">← Dashboard</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">Jobs for you</h1>
        <p className="text-ink-muted">Open jobs that fit your subjects, levels, travel distance and pay, best match first. Jobs you&apos;ve applied to are in <Link href="/teacher/applications" className="font-bold text-brand underline">My applications</Link>.</p>
      </div>
      <JobsForYou data={data} />
    </div>
  );
}
