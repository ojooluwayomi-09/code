import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card } from '@r2t/ui';
import { requireSession } from '@/features/auth/server';
import { VerificationChecklist } from '@/features/verification';
import { getMyVerification } from '@/features/verification/server';

export const metadata: Metadata = { title: 'Get verified' };

export default async function TeacherVerificationPage() {
  await requireSession({ role: 'TEACHER' });
  const data = await getMyVerification();
  const done = data.checks.filter((c) => c.status === 'VERIFIED').length;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/teacher/dashboard" className="text-sm font-bold text-brand hover:underline">← Dashboard</Link>
        <h1 className="text-2xl font-extrabold text-brand-900">Get verified</h1>
        <p className="text-ink-muted">Verified teachers get a ✓ badge on their profile and applications, and rank higher with schools.</p>
      </div>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink">{data.badgeTier === 'NEW' ? `${done} of 3 documents verified.` : 'You are verified. Your badge shows on your profile and applications.'}</p>
        {data.badgeTier !== 'NEW' && <Badge tone="brand">✓ Verified teacher</Badge>}
      </Card>
      <VerificationChecklist data={data} />
      <p className="text-xs text-ink-subtle">
        Your documents are private: only our review team can open them, every opening is recorded, and the images are deleted 90 days after the review.
        Schools only ever see the badge.
      </p>
    </div>
  );
}
