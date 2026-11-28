'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import {
  Curriculum, EMPLOYMENT_TYPE_LABELS, LAUNCH_STATE, LGAS, SUBJECTS, SaveJobSchema, SchoolLevel, jobRoutes, nairaToKobo, withParams, withQuery,
  type EmploymentType, type Job, type SalaryBenchmark, type SaveJobRequest, type School,
} from '@r2t/contracts';
import { payFit } from '@r2t/domain';
import { Alert, Button, Card, ChipGroup, Field, Select, TextArea, cx } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { isVerificationRequired } from '@/shared/auth/verification-error';
import { curriculumLabel, formatNaira, levelLabel, stateName, subjectName } from '@/shared/lib/format';

const SUBJECT_OPTIONS = SUBJECTS.map((s) => ({ value: s.code, label: s.name }));
const LEVEL_ORDER = Object.values(SchoolLevel);
const LEVELS = LEVEL_ORDER.map((l) => ({ value: l, label: levelLabel(l) }));
const CURRICULA = Object.values(Curriculum).map((c) => ({ value: c, label: curriculumLabel(c) }));
const TYPES = (Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((t) => ({ value: t, label: EMPLOYMENT_TYPE_LABELS[t] }));
const LGA_OPTIONS = (LGAS[LAUNCH_STATE] ?? []).map((l) => ({ value: l, label: l }));

const digits = (s: string) => s.replace(/\D/g, '');
const num = (s: string) => (s === '' ? undefined : Number(s));
const opt = (s: string) => (s.trim() === '' ? undefined : s.trim());

/** Create a job (as a draft, optionally publishing straight away) or edit one. Fields map 1:1 to SaveJobSchema. */
export function JobWizard({ school, job }: { school: School; job?: Job }) {
  const router = useRouter();
  const [title, setTitle] = useState(job?.title ?? '');
  const [subjectCode, setSubjectCode] = useState<string>(job?.subjectCode ?? '');
  const [levels, setLevels] = useState<SchoolLevel[]>(job?.levels ?? []);
  const [curricula, setCurricula] = useState<Curriculum[]>(job?.curricula ?? school.curricula);
  const [employmentType, setEmploymentType] = useState<EmploymentType>(job?.employmentType ?? 'FULL_TIME');
  const [salaryMin, setSalaryMin] = useState(job ? String(job.salary.minKobo / 100) : '');
  const [salaryMax, setSalaryMax] = useState(job ? String(job.salary.maxKobo / 100) : '');
  const [description, setDescription] = useState(job?.description ?? '');
  const [requirements, setRequirements] = useState(job?.requirements ?? '');
  const [minYears, setMinYears] = useState(job?.minYearsExperience?.toString() ?? '');
  const [lga, setLga] = useState(job?.location.lga ?? school.location.lga);
  const [startDate, setStartDate] = useState(job?.startDate ?? '');
  const [closesAt, setClosesAt] = useState(job?.closesAt ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'draft' | 'publish' | null>(null);

  // Pay guidance for the most senior level picked (pay rises with level).
  const level = useMemo(() => [...levels].sort((a, b) => LEVEL_ORDER.indexOf(b) - LEVEL_ORDER.indexOf(a))[0], [levels]);
  const [benchmark, setBenchmark] = useState<SalaryBenchmark | null>(null);
  useEffect(() => {
    setBenchmark(null);
    if (!subjectCode || !level) return;
    let live = true;
    api.call(withQuery(jobRoutes.salaryBenchmark, { subjectCode, level, stateCode: LAUNCH_STATE }))
      .then((b) => { if (live) setBenchmark(b); })
      .catch(() => undefined); // guidance is optional; never block posting
    return () => { live = false; };
  }, [subjectCode, level]);

  const payload: SaveJobRequest = {
    title: title.trim(),
    subjectCode: subjectCode as SaveJobRequest['subjectCode'],
    levels,
    curricula,
    employmentType,
    salary: { minKobo: nairaToKobo(num(salaryMin) ?? 0), maxKobo: nairaToKobo(num(salaryMax) ?? 0) },
    description: description.trim(),
    requirements: opt(requirements),
    minYearsExperience: num(minYears),
    location: { stateCode: LAUNCH_STATE, lga },
    startDate: opt(startDate),
    closesAt: opt(closesAt),
  };
  const hasPay = Boolean(num(salaryMin) && num(salaryMax));
  const fit = benchmark && hasPay ? payFit(payload.salary, benchmark) : null;

  async function save(publish: boolean) {
    setFormError(null);
    const check = SaveJobSchema.safeParse(payload);
    if (!check.success) {
      setErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      setFormError('Some fields need attention.');
      return;
    }
    setErrors({});
    setBusy(publish ? 'publish' : 'draft');
    try {
      const saved = job
        ? await api.call(withParams(jobRoutes.update, { jobId: job.id }), payload)
        : await api.call(withParams(jobRoutes.create, { schoolId: school.id }), payload);
      if (publish && saved.status !== 'OPEN') await api.call(withParams(jobRoutes.changeStatus, { jobId: saved.id }), { status: 'OPEN' });
      router.push(`/school/jobs/${saved.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.problem.errors) setErrors(Object.fromEntries(err.problem.errors.map((x) => [x.path, x.message])));
      setFormError(isVerificationRequired(err) ? 'Saved as a draft. To publish, verify your account first (Account → Verify).' : err instanceof ApiError ? err.message : 'Could not save. Check your connection and try again.');
      if (isVerificationRequired(err)) router.push('/account/verify');
    } finally {
      setBusy(null);
    }
  }

  const editingLive = job && job.status !== 'DRAFT';
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void save(false); }} noValidate className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-extrabold text-brand-900">The role</h2>
          <Field label="Job title" placeholder="e.g. SSS Mathematics Teacher" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Subject" placeholder="Choose a subject…" options={SUBJECT_OPTIONS} value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} error={errors.subjectCode} />
            <Select label="Type" options={TYPES} value={employmentType} onChange={(e) => setEmploymentType(e.target.value as EmploymentType)} />
          </div>
          <ChipGroup label="Levels" options={LEVELS} selected={levels} onChange={setLevels} error={errors.levels} />
          <ChipGroup label="Curricula" options={CURRICULA} selected={curricula} onChange={setCurricula} error={errors.curricula} />
        </Card>

        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-extrabold text-brand-900">Pay</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Monthly salary from (₦)" inputMode="numeric" placeholder="150000" value={salaryMin} onChange={(e) => setSalaryMin(digits(e.target.value))} error={errors['salary.minKobo']} />
            <Field label="Monthly salary to (₦)" inputMode="numeric" placeholder="250000" value={salaryMax} onChange={(e) => setSalaryMax(digits(e.target.value))} error={errors['salary.maxKobo']} />
          </div>
          <p className="text-sm text-ink-muted">Jobs that show pay get far more applicants. The salary is shown on the public job page.</p>
        </Card>

        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-extrabold text-brand-900">Details</h2>
          <TextArea label="Description" hint="Classes, timetable, what makes your school a good place to teach (40+ characters)." maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} />
          <TextArea label="Requirements (optional)" hint="e.g. B.Sc. Ed or PGDE, TRCN certificate, IGCSE experience." maxLength={2000} value={requirements} onChange={(e) => setRequirements(e.target.value)} error={errors.requirements} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Minimum years of experience (optional)" inputMode="numeric" value={minYears} onChange={(e) => setMinYears(digits(e.target.value))} error={errors.minYearsExperience} />
            <Select label="LGA" options={LGA_OPTIONS} value={lga} onChange={(e) => setLga(e.target.value)} error={errors['location.lga']} />
            <Field label="Start date (optional)" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} error={errors.startDate} />
            <Field label="Applications close (optional)" type="date" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} error={errors.closesAt} />
          </div>
          <p className="-mt-2 text-sm text-ink-muted">Only the LGA is shown publicly, never your street address.</p>
        </Card>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
        <PayGuide benchmark={benchmark} fit={fit} subjectCode={subjectCode} level={level} />
        {formError && <Alert>{formError}</Alert>}
        {job ? (
          <Button type="submit" loading={busy === 'draft'} disabled={busy !== null} fullWidth>Save changes</Button>
        ) : (
          <>
            <Button type="button" variant="accent" loading={busy === 'publish'} disabled={busy !== null} fullWidth onClick={() => void save(true)}>Publish job</Button>
            <Button type="submit" variant="outline" loading={busy === 'draft'} disabled={busy !== null} fullWidth>Save as draft</Button>
          </>
        )}
        {editingLive && <p className="text-xs text-ink-muted">Changes to an open job show on its public page straight away.</p>}
      </aside>
    </form>
  );
}

function PayGuide({ benchmark: b, fit, subjectCode, level }: { benchmark: SalaryBenchmark | null; fit: 'BELOW' | 'TYPICAL' | 'ABOVE' | null; subjectCode: string; level?: SchoolLevel }) {
  if (!subjectCode || !level) {
    return <Card className="text-sm text-ink-muted">Pick a subject and level to see typical pay for this role in {stateName(LAUNCH_STATE)}.</Card>;
  }
  if (!b) return <Card className="text-sm text-ink-muted">Loading typical pay…</Card>;
  const FIT = {
    BELOW: { text: 'Below typical pay. You may get fewer or less experienced applicants.', cls: 'text-danger' },
    TYPICAL: { text: 'In line with typical pay.', cls: 'text-success' },
    ABOVE: { text: 'Above typical pay. Expect strong interest.', cls: 'text-success' },
  } as const;
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="text-sm font-bold uppercase tracking-[1px] text-ink-muted">Typical monthly pay</h2>
      <p className="text-sm text-ink">{subjectName(subjectCode)}, {levelLabel(level)}</p>
      <p className="text-xl font-extrabold text-brand-900">{formatNaira(b.p25Kobo)} – {formatNaira(b.p75Kobo)}</p>
      <p className="text-sm text-ink-muted">Middle: {formatNaira(b.p50Kobo)}</p>
      {fit && <p className={cx('text-sm font-bold', FIT[fit].cls)}>{FIT[fit].text}</p>}
      <p className="text-xs text-ink-subtle">
        {b.source === 'PLATFORM'
          ? `Based on ${b.sampleSize} jobs posted on Ready 2 Teach in the last year.`
          : 'Starting estimate for Lagos private schools. This updates automatically as real jobs are posted.'}
      </p>
    </Card>
  );
}
