import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Alert, Badge, Card } from '@r2t/ui';
import { requireSession } from '@/features/auth/server';
import { CandidateList } from '@/features/applications';
import { getCandidates } from '@/features/applications/server';
import { SuggestedTeachers } from '@/features/matching';
import { getSuggestedTeachers } from '@/features/matching/server';
import { JOB_STATUS, JobStatusActions, JobWizard } from '@/features/jobs';
import { getJob } from '@/features/jobs/server';
import { getMyPrimarySchool } from '@/features/school-account/server';

export const metadata: Metadata = { title: 'Manage job' };

export default async function ManageJobPage({ params }: { params: Promise<{ jobId: string }> }) {
  await requireSession({ role: 'SCHOOL_MEMBER' });
  const [school, job] = await Promise.all([getMyPrimarySchool(), getJob((await params).jobId)]);
  if (!school) redirect('/school/dashboard');
  if (!job || job.schoolId !== school.id) notFound();
  const [candidates, suggested] = await Promise.all([
    job.status === 'DRAFT' ? [] : getCandidates(job.id),
    getSuggestedTeachers(job.id),
  ]);
  const status = JOB_STATUS[job.status];
  const isPublic = job.status !== 'DRAFT';
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/school/jobs" className="text-sm font-bold text-brand hover:underline">← Jobs</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">{job.title}</h1>
      </div>
      {job.hiddenByModeration && (
        <Alert>The Ready 2 Teach team has hidden this job after a report. It isn&apos;t on the jobs board and can&apos;t receive new applications. Candidates who already applied can still see it. If you think this is a mistake, contact support.</Alert>
      )}
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={status.tone}>{status.label}</Badge>
          {isPublic && !job.hiddenByModeration && <Link href={`/jobs/${job.slug}`} className="text-sm font-bold text-brand hover:underline">View public page →</Link>}
        </div>
        {job.status === 'DRAFT' && <p className="text-sm text-ink-muted">Only your team can see this draft. Publish it to list it on the jobs board.</p>}
        <JobStatusActions job={job} />
      </Card>
      {job.status !== 'DRAFT' && (
        <section className="flex flex-col gap-3" aria-labelledby="candidates">
          <h2 id="candidates" className="text-xl font-extrabold text-brand-900">Candidates ({candidates.length})</h2>
          <CandidateList candidates={candidates} />
        </section>
      )}
      {(job.status === 'DRAFT' || job.status === 'OPEN' || job.status === 'PAUSED') && (
        <section className="flex flex-col gap-3" aria-labelledby="suggested">
          <div>
            <h2 id="suggested" className="text-xl font-extrabold text-brand-900">Suggested teachers ({suggested.length})</h2>
            <p className="text-sm text-ink-muted">Teachers with public profiles who fit this job and haven&apos;t applied yet. Share the job link with them, or wait for them to find it.</p>
          </div>
          <SuggestedTeachers teachers={suggested} />
        </section>
      )}
      <h2 className="text-xl font-extrabold text-brand-900">Job details</h2>
      {job.status === 'FILLED' ? (
        <Card className="text-sm text-ink-muted">This job has been filled, so it can no longer be edited. Post a new job to hire again.</Card>
      ) : (
        <JobWizard school={school} job={job} />
      )}
    </div>
  );
}
