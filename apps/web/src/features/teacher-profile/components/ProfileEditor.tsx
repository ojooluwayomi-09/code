'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import {
  Curriculum, EducationLevel, LAUNCH_STATE, LGAS, SchoolLevel, SUBJECTS, SaveTeacherProfileSchema, nairaToKobo, teacherRoutes,
  type SaveTeacherProfileRequest, type TeacherProfile, type TeacherSubject,
} from '@r2t/contracts';
import { computeProfileStrength, strengthInputFromProfile } from '@r2t/domain';
import { Alert, Button, Card, ChipGroup, Field, Select, TextArea, cx } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { curriculumLabel, EDUCATION_LABELS, levelLabel, stateName, subjectName } from '@/shared/lib/format';
import { BLOCKS, DAYS, blocksToSlots, slotsToBlocks, type BlockKey } from '../availability';
import { StrengthMeter } from './StrengthMeter';

type SubjectCode = TeacherSubject['subjectCode'];

const CURRICULA = Object.values(Curriculum).map((c) => ({ value: c, label: curriculumLabel(c) }));
const LEVELS = Object.values(SchoolLevel).map((l) => ({ value: l, label: levelLabel(l) }));
const SUBJECT_OPTIONS = SUBJECTS.map((s) => ({ value: s.code as SubjectCode, label: s.name }));
const EDUCATION = Object.values(EducationLevel).map((e) => ({ value: e, label: EDUCATION_LABELS[e] }));
const LGA_OPTIONS = (LGAS[LAUNCH_STATE] ?? []).map((l) => ({ value: l, label: l }));

const toNumber = (s: string): number | undefined => (s.trim() === '' || Number.isNaN(Number(s)) ? undefined : Number(s));
const toText = (s: string): string | undefined => (s.trim() === '' ? undefined : s.trim());

/** Whole-profile editor. Sections map 1:1 to SaveTeacherProfileSchema in @r2t/contracts. */
export function ProfileEditor({ initial, defaultName }: { initial: TeacherProfile | null; defaultName?: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initial?.fullName ?? defaultName ?? '');
  const [headline, setHeadline] = useState(initial?.headline ?? '');
  const [bio, setBio] = useState(initial?.bio ?? '');
  const [educationLevel, setEducationLevel] = useState<string>(initial?.educationLevel ?? '');
  const [years, setYears] = useState(initial?.yearsExperience?.toString() ?? '');
  const [lga, setLga] = useState(initial?.location?.lga ?? '');
  const [commute, setCommute] = useState(initial?.maxCommuteKm?.toString() ?? '');
  const [salaryMin, setSalaryMin] = useState(initial?.salary ? String(initial.salary.minKobo / 100) : '');
  const [salaryMax, setSalaryMax] = useState(initial?.salary ? String(initial.salary.maxKobo / 100) : '');
  const [subjects, setSubjects] = useState<TeacherSubject[]>(initial?.subjects ?? []);
  const [curricula, setCurricula] = useState<Curriculum[]>(initial?.curricula ?? []);
  const [blocks, setBlocks] = useState<Set<BlockKey>>(() => slotsToBlocks(initial?.availability ?? []));
  const [video, setVideo] = useState(initial?.videoEmbedUrl ?? '');
  const [isPublic, setIsPublic] = useState(initial?.isPublic ?? true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);

  const payload: SaveTeacherProfileRequest = useMemo(() => {
    const min = toNumber(salaryMin);
    const max = toNumber(salaryMax);
    return {
      fullName: fullName.trim(),
      headline: toText(headline),
      bio: toText(bio),
      educationLevel: (educationLevel || undefined) as EducationLevel | undefined,
      yearsExperience: toNumber(years),
      location: lga ? { stateCode: LAUNCH_STATE, lga } : undefined,
      maxCommuteKm: toNumber(commute),
      salary: min !== undefined && max !== undefined ? { minKobo: nairaToKobo(min), maxKobo: nairaToKobo(max) } : undefined,
      subjects,
      curricula,
      availability: blocksToSlots(blocks),
      videoEmbedUrl: toText(video),
      isPublic,
    };
  }, [fullName, headline, bio, educationLevel, years, lga, commute, salaryMin, salaryMax, subjects, curricula, blocks, video, isPublic]);

  // Same rule the API uses, so the meter matches the saved score exactly.
  const strength = computeProfileStrength(
    strengthInputFromProfile(
      { ...payload, subjects, curricula, availability: payload.availability ?? [] },
      { hasPhoto: Boolean(initial?.photoUrl), hasVideoFile: Boolean(initial?.videoUrl), portfolioCount: initial?.portfolio.length ?? 0 },
    ),
  );

  const setSubjectCodes = (codes: SubjectCode[]) =>
    setSubjects((prev) => codes.map((code) => prev.find((s) => s.subjectCode === code) ?? { subjectCode: code, levels: [] }));
  const setSubjectLevels = (code: SubjectCode, levels: SchoolLevel[]) =>
    setSubjects((prev) => prev.map((s) => (s.subjectCode === code ? { ...s, levels } : s)));
  const toggleBlock = (key: BlockKey) =>
    setBlocks((prev) => { const next = new Set(prev); if (next.has(key)) next.delete(key); else next.add(key); return next; });

  async function save(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if ((salaryMin === '') !== (salaryMax === '')) {
      setErrors({ 'salary.maxKobo': 'Enter both a minimum and a maximum' });
      return;
    }
    const check = SaveTeacherProfileSchema.safeParse(payload);
    if (!check.success) {
      setErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      setFormError('Some fields need attention.');
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api.call(teacherRoutes.saveMine, payload);
      setSavedAt(new Date());
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.problem.errors) {
        setErrors(Object.fromEntries(err.problem.errors.map((x) => [x.path, x.message])));
      }
      setFormError(err instanceof ApiError ? err.message : 'Could not save. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-extrabold text-brand-900">About you</h2>
          <Field label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} error={errors.fullName} autoComplete="name" />
          <Field label="Headline" hint="One line schools see first, e.g. “Maths teacher, WAEC specialist”" maxLength={120} value={headline} onChange={(e) => setHeadline(e.target.value)} error={errors.headline} />
          <TextArea label="Bio" hint="Your teaching style, results and what you're looking for (40+ characters)." maxLength={1500} value={bio} onChange={(e) => setBio(e.target.value)} error={errors.bio} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Highest qualification" placeholder="Choose…" options={EDUCATION} value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} />
            <Field label="Years of teaching" inputMode="numeric" value={years} onChange={(e) => setYears(e.target.value.replace(/\D/g, ''))} error={errors.yearsExperience} />
          </div>
        </Card>

        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-extrabold text-brand-900">What you teach</h2>
          <ChipGroup label="Subjects" size="sm" options={SUBJECT_OPTIONS} selected={subjects.map((s) => s.subjectCode)} onChange={setSubjectCodes} hint="Pick up to 10." error={errors.subjects} />
          {subjects.map((s, i) => (
            <div key={s.subjectCode} className="rounded-control border border-line p-4">
              <ChipGroup
                label={`${subjectName(s.subjectCode)}: levels`}
                size="sm"
                options={LEVELS}
                selected={s.levels}
                onChange={(levels) => setSubjectLevels(s.subjectCode, levels)}
                error={errors[`subjects.${i}.levels`]}
              />
            </div>
          ))}
          <ChipGroup label="Curricula you've taught" options={CURRICULA} selected={curricula} onChange={setCurricula} />
        </Card>

        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-extrabold text-brand-900">Location &amp; pay</h2>
          <p className="-mt-3 text-sm text-ink-muted">Only your LGA is ever shown publicly. Pay and commute are visible to schools you apply to, never on your public page.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="State" options={[{ value: LAUNCH_STATE, label: stateName(LAUNCH_STATE) }]} value={LAUNCH_STATE} disabled />
            <Select label="LGA" placeholder="Choose your LGA…" options={LGA_OPTIONS} value={lga} onChange={(e) => setLga(e.target.value)} error={errors['location.lga']} />
            <Field label="Max commute (km)" inputMode="numeric" value={commute} onChange={(e) => setCommute(e.target.value.replace(/\D/g, ''))} error={errors.maxCommuteKm} />
            <div />
            <Field label="Monthly salary from (₦)" inputMode="numeric" placeholder="150000" value={salaryMin} onChange={(e) => setSalaryMin(e.target.value.replace(/\D/g, ''))} />
            <Field label="Monthly salary to (₦)" inputMode="numeric" placeholder="250000" value={salaryMax} onChange={(e) => setSalaryMax(e.target.value.replace(/\D/g, ''))} error={errors['salary.maxKobo']} />
          </div>
        </Card>

        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-extrabold text-brand-900">Weekly availability</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-separate border-spacing-1.5 text-sm">
              <thead>
                <tr><th className="sr-only">Time of day</th>{DAYS.map((d) => <th key={d.weekday} className="font-bold text-ink-muted">{d.label}</th>)}</tr>
              </thead>
              <tbody>
                {BLOCKS.map((b) => (
                  <tr key={b.key}>
                    <th scope="row" className="pr-2 text-left font-bold text-ink">{b.label}<span className="block text-xs font-normal text-ink-subtle">{b.hint}</span></th>
                    {DAYS.map((d) => {
                      const key = `${d.weekday}-${b.key}` as BlockKey;
                      const on = blocks.has(key);
                      return (
                        <td key={key}>
                          <button
                            type="button"
                            aria-pressed={on}
                            aria-label={`${d.label} ${b.label}`}
                            onClick={() => toggleBlock(key)}
                            className={cx('h-10 w-full rounded-lg border-2 transition', on ? 'border-brand bg-brand text-white' : 'border-line bg-surface hover:border-brand')}
                          >
                            {on ? '✓' : ''}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-extrabold text-brand-900">Video link &amp; visibility</h2>
          <Field
            label="YouTube or Vimeo link"
            hint={initial ? "Already on YouTube or Vimeo? Paste the link. Or upload a video file in the Video intro section." : "A 60-second intro helps you rank higher. You can also upload a video file after creating your profile."}
            placeholder="https://youtu.be/…"
            value={video}
            onChange={(e) => setVideo(e.target.value)}
            error={errors.videoEmbedUrl}
          />
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            <span><span className="font-bold text-ink">Show my profile publicly</span> — schools and search engines (like Google) can find it. Turn off to hide it everywhere except from schools you apply to.</span>
          </label>
        </Card>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
        <StrengthMeter percent={strength.percent} nextAction={strength.nextAction} />
        {formError && <Alert>{formError}</Alert>}
        {savedAt && !formError && <Alert tone="info">Saved at {savedAt.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}.</Alert>}
        <Button type="submit" loading={busy} fullWidth>{initial ? 'Save changes' : 'Create my profile'}</Button>
      </aside>
    </form>
  );
}
