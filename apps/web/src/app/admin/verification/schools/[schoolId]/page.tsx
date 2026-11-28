import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card } from '@r2t/ui';
import { DecisionForm, DocumentViewer } from '@/features/verification';
import { getSchoolForReview } from '@/features/verification/server';

export const metadata = { title: 'Review school' };

export default async function ReviewSchoolPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const s = await getSchoolForReview((await params).schoolId);
  if (!s) notFound();
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/verification" className="text-sm font-bold text-brand hover:underline">← Queue</Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <Card className="flex flex-col gap-3">
          <h1 className="text-xl font-extrabold text-brand-900">{s.name}</h1>
          <p className="text-sm text-ink">{s.addressLine}, {s.lga}</p>
          <p className="text-sm"><span className="text-ink-muted">CAC number:</span> <span className="font-bold">{s.cacNumber ?? 'Not given'}</span></p>
          <a href="https://search.cac.gov.ng/home" target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-brand underline">Open CAC public search</a>
          <h2 className="pt-2 font-bold text-ink">CAC certificate</h2>
          <DocumentViewer url={s.cacDocumentUrl} mime={s.cacDocumentUrl?.includes('.pdf') ? 'application/pdf' : null} title={`CAC certificate for ${s.name}`} />
        </Card>
        {s.verificationStatus === 'PENDING'
          ? <Card><DecisionForm kind="school" id={s.id} /></Card>
          : <Card className="text-sm text-ink-muted">Already decided: {s.verificationStatus.toLowerCase()}.</Card>}
      </div>
    </div>
  );
}
