import Link from 'next/link';
import { computeProfileStrength, strengthInputFromProfile } from '@r2t/domain';
import { Card, buttonClasses } from '@r2t/ui';
import { requireSession } from '@/features/auth/server';
import { StrengthMeter } from '@/features/teacher-profile';
import { getMyTeacherProfile } from '@/features/teacher-profile/server';
import { ProfileViewsCard } from '@/features/analytics';
import { getMyProfileViews } from '@/features/analytics/server';
import { JobsForYou } from '@/features/matching';
import { UpcomingInterviews } from '@/features/scheduling';
import { getUpcomingInterviews } from '@/features/scheduling/server';
import { getJobsForMe } from '@/features/matching/server';

export default async function TeacherDashboardPage() {
  await requireSession({ role: 'TEACHER' });
  const profile = await getMyTeacherProfile();

  if (!profile) {
    const empty = computeProfileStrength(strengthInputFromProfile({ subjects: [], curricula: [], availability: [] }));
    return (
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-3">
          <h1 className="text-2xl font-extrabold text-brand-900">Welcome! Let&apos;s build your profile</h1>
          <p className="text-ink-muted">Schools find teachers through their profiles. It takes about 5 minutes.</p>
          <div><Link href="/teacher/profile" className={buttonClasses('primary')}>Create my profile</Link></div>
        </Card>
        <StrengthMeter percent={empty.percent} nextAction={empty.nextAction} />
      </div>
    );
  }

  const [matches, views, interviews] = await Promise.all([getJobsForMe(), getMyProfileViews(), getUpcomingInterviews()]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-4">
          {profile.photoUrl && <img src={profile.photoUrl} alt="" width={56} height={56} className="h-14 w-14 rounded-full object-cover" />}
          <h1 className="text-2xl font-extrabold text-brand-900">Hello, {profile.fullName.split(' ')[0]}</h1>
        </div>
        <p className="text-ink-muted">Find open jobs and track your applications.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/jobs" className={buttonClasses('accent', 'px-5 py-2.5')}>Browse jobs</Link>
          <Link href="/teacher/applications" className={buttonClasses('primary', 'px-5 py-2.5')}>My applications</Link>
          <Link href="/teacher/profile" className={buttonClasses('outline', 'px-5 py-2.5')}>Edit profile</Link>
          <Link href="/teacher/verification" className={buttonClasses('outline', 'px-5 py-2.5')}>{profile.badgeTier === 'NEW' ? 'Get verified' : '✓ Verified'}</Link>
          {profile.isPublic && <Link href={`/t/${profile.slug}`} className={buttonClasses('outline', 'px-5 py-2.5')}>View public page</Link>}
        </div>
        {!profile.isPublic && <p className="text-sm text-ink-muted">Your profile is hidden from the public. You can turn this on in your profile settings.</p>}
      </Card>
      <div className="flex flex-col gap-6 lg:row-span-2">
        <StrengthMeter percent={profile.strength.percent} nextAction={profile.strength.nextAction} />
        <UpcomingInterviews items={interviews} />
        <ProfileViewsCard stats={views} />
      </div>
      <section className="flex flex-col gap-3 lg:col-start-1" aria-labelledby="for-you">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="for-you" className="text-xl font-extrabold text-brand-900">Jobs for you</h2>
          {matches.items.length > 3 && <Link href="/teacher/jobs" className="text-sm font-bold text-brand hover:underline">See all {matches.items.length} →</Link>}
        </div>
        <JobsForYou data={matches} limit={3} />
      </section>
    </div>
  );
}
