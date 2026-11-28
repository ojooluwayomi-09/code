import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireSession } from '@/features/auth/server';
import { CandidateDetailView } from '@/features/applications';
import { getCandidate } from '@/features/applications/server';
import { recordView } from '@/shared/analytics/record-view';

export const metadata: Metadata = { title: 'Candidate' };

export default async function CandidatePage({ params }: { params: Promise<{ applicationId: string }> }) {
  await requireSession({ role: 'SCHOOL_MEMBER' });
  const candidate = await getCandidate((await params).applicationId);
  if (!candidate) notFound();
  await recordView('TEACHER', candidate.teacher.slug);
  return (
    <div className="flex flex-col gap-4">
      <Link href={`/school/jobs/${candidate.job.id}`} className="text-sm font-bold text-brand hover:underline">← Candidates for {candidate.job.title}</Link>
      <CandidateDetailView c={candidate} />
    </div>
  );
}
