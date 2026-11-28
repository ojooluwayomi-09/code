import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireSession } from '@/features/auth/server';
import { SchoolForm } from '@/features/school-account';
import { getMyPrimarySchool } from '@/features/school-account/server';

export const metadata: Metadata = { title: 'School details' };

export default async function SchoolProfilePage() {
  await requireSession({ role: 'SCHOOL_MEMBER' });
  const school = await getMyPrimarySchool();
  if (!school || school.myRole === 'RECRUITER') redirect('/school/dashboard');
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-extrabold text-brand-900">School details</h1>
      <SchoolForm school={school} onDone="/school/dashboard" />
    </div>
  );
}
