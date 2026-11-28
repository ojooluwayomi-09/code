import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteFooter, SiteHeader } from '@/features/marketing';
import { ReportButton } from '@/features/moderation';
import { PublicProfileView } from '@/features/teacher-profile';
import { getPublicTeacherProfile } from '@/features/teacher-profile/server';
import { recordView } from '@/shared/analytics/record-view';
import { stateName, subjectName } from '@/shared/lib/format';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPublicTeacherProfile((await params).slug);
  if (!p) return { title: 'Teacher not found', robots: { index: false } };
  const subjects = p.subjects.map((s) => subjectName(s.subjectCode)).slice(0, 3).join(', ');
  const where = p.area ? ` in ${p.area.lga}, ${stateName(p.area.stateCode)}` : '';
  const description = p.headline ?? `${subjects ? `${subjects} teacher` : 'Teacher'}${where} on Ready 2 Teach.`;
  return {
    title: `${p.fullName}${subjects ? ` — ${subjects} teacher` : ''}`,
    description,
    alternates: { canonical: `/t/${p.slug}` },
    openGraph: { type: 'profile', title: p.fullName, description, ...(p.photoUrl ? { images: [{ url: p.photoUrl }] } : {}) },
  };
}

export default async function PublicTeacherPage({ params }: Props) {
  const p = await getPublicTeacherProfile((await params).slug);
  if (!p) notFound();
  await recordView('TEACHER', p.slug);

  // Structured data so search engines understand this is a teacher's profile.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.fullName,
    jobTitle: p.headline ?? 'Teacher',
    knowsAbout: p.subjects.map((s) => subjectName(s.subjectCode)),
    ...(p.photoUrl ? { image: p.photoUrl } : {}),
    ...(p.area ? { address: { '@type': 'PostalAddress', addressLocality: p.area.lga, addressRegion: stateName(p.area.stateCode), addressCountry: 'NG' } } : {}),
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[860px] px-4 py-10 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
        <PublicProfileView profile={p} />
        <div className="mt-6 flex justify-end"><ReportButton targetType="TEACHER" target={p.slug} /></div>
      </main>
      <SiteFooter />
    </>
  );
}
