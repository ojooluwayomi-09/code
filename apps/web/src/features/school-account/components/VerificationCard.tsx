'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import { schoolRoutes, withParams, type School } from '@r2t/contracts';
import { Alert, Badge, Button, Card, Field, ProgressBar } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { acceptFor, checkFile, errorMessage, uploadFile } from '@/shared/upload';

const STATUS = {
  UNVERIFIED: { tone: 'neutral', label: 'Not verified' },
  PENDING: { tone: 'warning', label: 'Verification in review' },
  VERIFIED: { tone: 'success', label: '✓ Verified school' },
  REJECTED: { tone: 'danger', label: 'Verification not approved' },
} as const;

export function VerificationCard({ school }: { school: School }) {
  const router = useRouter();
  const [cac, setCac] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState<File | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const status = STATUS[school.verificationStatus];
  const canRequest = (school.verificationStatus === 'UNVERIFIED' || school.verificationStatus === 'REJECTED') && school.myRole !== 'RECRUITER';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      // The certificate is optional but speeds up review. Upload it first, then send the request.
      let cacDocumentAssetId: string | undefined;
      if (doc) {
        setProgress(0);
        cacDocumentAssetId = (await uploadFile('SCHOOL_DOCUMENT', doc, setProgress)).id;
      }
      await api.call(withParams(schoolRoutes.requestVerification, { schoolId: school.id }), { cacNumber: cac, cacDocumentAssetId });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldError('cacNumber') ?? err.message) : errorMessage(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-brand-900">Verification</h2>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      {school.verificationStatus === 'PENDING' && (
        <p className="text-sm text-ink-muted">Our team is checking CAC number <span className="font-bold text-ink">{school.cacNumber}</span>{school.hasCacDocument ? ' and your certificate' : ''}. This usually takes 1–2 working days.</p>
      )}
      {school.verificationStatus === 'VERIFIED' && <p className="text-sm text-ink-muted">Teachers see a verified badge on your jobs. Renaming the school sends it back for a quick re-check.</p>}
      {school.verificationStatus === 'REJECTED' && school.verificationNote && (
        <Alert>Not approved: {school.verificationNote} Please check the details and request again.</Alert>
      )}
      {canRequest && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <p className="text-sm text-ink-muted">Verified schools get far more applications. Enter your CAC registration number. Adding your CAC certificate makes review faster.</p>
          <Field label="CAC registration number" placeholder="RC123456" value={cac} onChange={(e) => setCac(e.target.value)} error={error ?? undefined} />
          <div className="flex flex-col gap-2">
            <span className="text-sm font-bold text-ink">CAC certificate <span className="font-normal text-ink-muted">(optional, PDF/JPG/PNG, max 10 MB)</span></span>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" className="px-4 py-2 text-sm" onClick={() => fileInput.current?.click()}>{doc ? 'Choose a different file' : 'Choose file'}</Button>
              {doc && <span className="text-sm text-ink">{doc.name}</span>}
              {doc && <Button type="button" variant="ghost" className="px-3 py-2 text-sm" onClick={() => setDoc(null)}>Remove</Button>}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept={acceptFor('SCHOOL_DOCUMENT')}
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                e.target.value = '';
                if (!f) return;
                const problem = checkFile('SCHOOL_DOCUMENT', f);
                setDocError(problem);
                setDoc(problem ? null : f);
              }}
            />
            {docError && <Alert>{docError}</Alert>}
            {progress !== null && <ProgressBar percent={progress * 100} label="Upload progress" />}
          </div>
          <div><Button type="submit" variant="accent" loading={busy} disabled={cac.trim().length < 5}>Request verification</Button></div>
        </form>
      )}
      {error && !canRequest && <Alert>{error}</Alert>}
    </Card>
  );
}
