import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter, SiteHeader } from '@/features/marketing';
import { getSession } from '@/features/auth/server';
import { JobApplyBox } from '@/features/applications/server';
import { PublicJobView } from '@/features/jobs';
import { getPublicJob } from '@/features/jobs/server';
import { recordView } from '@/shared/analytics/record-view';
import { formatNaira, stateName } from '@/shared/lib/format';
import { ReportButton } from '@/features/moderation';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const j = await getPublicJob((await params).slug);
  if (!j) return { title: 'Job not found', robots: { index: false } };
  const description = `${j.school.name} is hiring in ${j.area.lga}, ${stateName(j.area.stateCode)}. ${formatNaira(j.salary.minKobo)}–${formatNaira(j.salary.maxKobo)} a month.`;
  return {
    title: `${j.title} at ${j.school.name}`,
    description,
    alternates: { canonical: `/jobs/${j.slug}` },
    // Closed jobs stay reachable for old links but drop out of search results.
    robots: j.acceptingApplications ? undefined : { index: false },
    openGraph: { type: 'website', title: `${j.title}: ${formatNaira(j.salary.minKobo)}–${formatNaira(j.salary.maxKobo)}/month`, description },
  };
}

const EMPLOYMENT = { FULL_TIME: 'FULL_TIME', PART_TIME: 'PART_TIME', CONTRACT: 'CONTRACTOR' } as const;

export default async function PublicJobPage({ params }: Props) {
  const [j, session] = await Promise.all([getPublicJob((await params).slug), getSession().catch(() => null)]);
  if (!j) notFound();
  await recordView('JOB', j.slug);

  // Google for Jobs structured data. Only for jobs still accepting applications.
  const jsonLd = j.acceptingApplications ? {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: j.title,
    description: j.description,
    datePosted: j.postedAt,
    ...(j.closesAt ? { validThrough: `${j.closesAt}T23:59:59+01:00` } : {}),
    employmentType: EMPLOYMENT[j.employmentType],
    hiringOrganization: { '@type': 'Organization', name: j.school.name },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.area.lga, addressRegion: stateName(j.area.stateCode), addressCountry: 'NG' } },
    baseSalary: {
      '@type': 'MonetaryAmount',
      currency: 'NGN',
      value: { '@type': 'QuantitativeValue', minValue: j.salary.minKobo / 100, maxValue: j.salary.maxKobo / 100, unitText: 'MONTH' },
    },
  } : null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[860px] flex-col gap-4 px-4 py-10 sm:px-6">
        {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
        <Link href="/jobs" className="text-sm font-bold text-brand hover:underline">← All jobs</Link>
        <PublicJobView job={j} action={<JobApplyBox jobSlug={j.slug} accepting={j.acceptingApplications} session={session} />} />
        <div className="flex justify-end"><ReportButton targetType="JOB" target={j.slug} /></div>
      </main>
      <SiteFooter />
    </>
  );
}
