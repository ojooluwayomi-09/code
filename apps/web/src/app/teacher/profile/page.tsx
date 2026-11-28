import type { Metadata } from 'next';
import { Alert } from '@r2t/ui';
import { requireSession } from '@/features/auth/server';
import { ProfileEditor, ProfileFiles } from '@/features/teacher-profile';
import { getMyTeacherProfile } from '@/features/teacher-profile/server';

export const metadata: Metadata = { title: 'Your profile' };

export default async function TeacherProfilePage() {
  await requireSession({ role: 'TEACHER' });
  const profile = await getMyTeacherProfile();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-extrabold text-brand-900">{profile ? 'Your profile' : 'Create your profile'}</h1>
      {profile?.hiddenByModeration && (
        <Alert>Your profile is hidden from schools and search after a report to our team. Schools you've applied to can still see it. If you think this is a mistake, contact support.</Alert>
      )}
      {profile && (
        <section aria-labelledby="files-heading" className="flex flex-col gap-3">
          <h2 id="files-heading" className="sr-only">Photo, video and portfolio</h2>
          <ProfileFiles profile={profile} />
        </section>
      )}
      {!profile && <p className="text-sm text-ink-muted">After you create your profile you can add a photo, video and portfolio files.</p>}
      <ProfileEditor initial={profile} />
    </div>
  );
}
