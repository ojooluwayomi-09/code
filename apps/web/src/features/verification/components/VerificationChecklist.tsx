'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { CHECK_LABELS, verificationRoutes, type CheckType, type MyVerification } from '@r2t/contracts';
import { Alert, Badge, Button, Card, Field, ProgressBar } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { acceptFor, errorMessage, uploadFile } from '@/shared/upload';
import { formatDate } from '@/shared/lib/format';

const TYPES: CheckType[] = ['ID_DOCUMENT', 'DEGREE', 'TRCN'];
const HELP: Record<CheckType, string> = {
  ID_DOCUMENT: "National ID card or NIN slip, international passport, driver's licence or voter's card.",
  DEGREE: 'Your highest teaching qualification: B.Ed, B.Sc + PGDE, NCE, etc.',
  TRCN: 'Your Teachers Registration Council of Nigeria certificate.',
};
const STATUS = {
  IN_REVIEW: { tone: 'warning', label: 'In review' },
  VERIFIED: { tone: 'success', label: '✓ Verified' },
  REJECTED: { tone: 'danger', label: 'Not approved' },
} as const;

/** The three documents for the Verified badge, each with its status and an upload button. */
export function VerificationChecklist({ data }: { data: MyVerification }) {
  return (
    <div className="flex flex-col gap-4">
      {TYPES.map((t) => <CheckCard key={t} type={t} check={data.checks.find((c) => c.type === t)} />)}
    </div>
  );
}

function CheckCard({ type, check }: { type: CheckType; check?: MyVerification['checks'][number] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [trcn, setTrcn] = useState(check?.documentNumber ?? '');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canUpload = check?.status !== 'VERIFIED';

  async function onFile(file: File) {
    setError(null);
    setProgress(0);
    try {
      const asset = await uploadFile('VERIFICATION_DOCUMENT', file, setProgress);
      await api.call(verificationRoutes.submit, { type, assetId: asset.id, documentNumber: trcn.trim() || undefined });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldError('documentNumber') ?? err.message) : errorMessage(err));
    } finally {
      setProgress(null);
      if (input.current) input.current.value = '';
    }
  }

  function pick() {
    if (type === 'TRCN' && trcn.trim().length < 4) { setError('Enter your TRCN registration number first.'); return; }
    input.current?.click();
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-brand-900">{CHECK_LABELS[type]}</h2>
        {check ? <Badge tone={STATUS[check.status].tone}>{STATUS[check.status].label}</Badge> : <Badge>Not uploaded</Badge>}
      </div>
      <p className="text-sm text-ink-muted">{HELP[type]}</p>
      {check?.status === 'IN_REVIEW' && <p className="text-sm text-ink">Uploaded {formatDate(check.submittedAt)}. Our team usually reviews within 2 working days.</p>}
      {check?.status === 'REJECTED' && check.rejectionReason && <Alert>Not approved: {check.rejectionReason} Please upload a clearer or correct copy.</Alert>}
      {type === 'TRCN' && canUpload && (
        <Field label="TRCN registration number" placeholder="e.g. TRCN/LA/12345" value={trcn} onChange={(e) => setTrcn(e.target.value)} maxLength={40} />
      )}
      {canUpload && (
        <div>
          <Button type="button" variant={check ? 'outline' : 'accent'} className="px-4 py-2 text-sm" loading={progress !== null} onClick={pick}>
            {check ? 'Upload a new copy' : 'Upload'}
          </Button>
        </div>
      )}
      <input ref={input} type="file" accept={acceptFor('VERIFICATION_DOCUMENT')} className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
      {progress !== null && <ProgressBar percent={progress * 100} label="Upload progress" />}
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}
