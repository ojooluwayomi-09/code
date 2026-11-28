'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import {
  Curriculum, LAUNCH_STATE, LGAS, SaveSchoolSchema, SchoolLevel, schoolRoutes, withParams, type SaveSchoolRequest, type School,
} from '@r2t/contracts';
import { Alert, Button, Card, ChipGroup, Field, Select, TextArea } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { curriculumLabel, levelLabel, stateName } from '@/shared/lib/format';

const CURRICULA = Object.values(Curriculum).map((c) => ({ value: c, label: curriculumLabel(c) }));
const LEVELS = Object.values(SchoolLevel).map((l) => ({ value: l, label: levelLabel(l) }));
const LGA_OPTIONS = (LGAS[LAUNCH_STATE] ?? []).map((l) => ({ value: l, label: l }));
const opt = (s: string) => (s.trim() === '' ? undefined : s.trim());

/** Create a school (no `school`) or edit one. Fields map 1:1 to SaveSchoolSchema. */
export function SchoolForm({ school, onDone }: { school?: School; onDone?: string }) {
  const router = useRouter();
  const [name, setName] = useState(school?.name ?? '');
  const [lga, setLga] = useState(school?.location.lga ?? '');
  const [addressLine, setAddressLine] = useState(school?.addressLine ?? '');
  const [curricula, setCurricula] = useState<Curriculum[]>(school?.curricula ?? []);
  const [levels, setLevels] = useState<SchoolLevel[]>(school?.levels ?? []);
  const [phone, setPhone] = useState(school?.phone ?? '');
  const [email, setEmail] = useState(school?.email ?? '');
  const [website, setWebsite] = useState(school?.website ?? '');
  const [description, setDescription] = useState(school?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const payload: SaveSchoolRequest = {
      name: name.trim(),
      location: { stateCode: LAUNCH_STATE, lga },
      addressLine: addressLine.trim(),
      curricula,
      levels,
      phone: opt(phone),
      email: opt(email),
      website: opt(website),
      description: opt(description),
    };
    const check = SaveSchoolSchema.safeParse(payload);
    if (!check.success) {
      setErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      setFormError('Some fields need attention.');
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      if (school) await api.call(withParams(schoolRoutes.update, { schoolId: school.id }), payload);
      else await api.call(schoolRoutes.create, payload);
      if (onDone) router.push(onDone);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.problem.errors) setErrors(Object.fromEntries(err.problem.errors.map((x) => [x.path, x.message])));
      setFormError(err instanceof ApiError ? err.message : 'Could not save. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <Card className="flex flex-col gap-5">
        <h2 className="text-lg font-extrabold text-brand-900">School details</h2>
        <Field label="School name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="organization" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Select label="State" options={[{ value: LAUNCH_STATE, label: stateName(LAUNCH_STATE) }]} value={LAUNCH_STATE} disabled />
          <Select label="LGA" placeholder="Choose the LGA…" options={LGA_OPTIONS} value={lga} onChange={(e) => setLga(e.target.value)} error={errors['location.lga']} />
        </div>
        <Field label="Street address" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} error={errors.addressLine} autoComplete="street-address" />
        <ChipGroup label="Curricula" options={CURRICULA} selected={curricula} onChange={setCurricula} error={errors.curricula} />
        <ChipGroup label="Levels" options={LEVELS} selected={levels} onChange={setLevels} error={errors.levels} />
      </Card>
      <Card className="flex flex-col gap-5">
        <h2 className="text-lg font-extrabold text-brand-900">Contact &amp; description <span className="text-sm font-medium text-ink-muted">(optional)</span></h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="School phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
          <Field label="School email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        </div>
        <Field label="Website" placeholder="https://…" value={website} onChange={(e) => setWebsite(e.target.value)} error={errors.website} />
        <TextArea label="About the school" hint="Ethos, facilities, what makes it a great place to teach." maxLength={1500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Card>
      {formError && <Alert>{formError}</Alert>}
      <div><Button type="submit" loading={busy}>{school ? 'Save changes' : 'Create school'}</Button></div>
    </form>
  );
}
