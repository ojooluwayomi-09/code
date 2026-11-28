'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  MAX_INTRO_VIDEO_SECONDS, MAX_PORTFOLIO_ITEMS, PortfolioItemTypeSchema, teacherRoutes, withParams,
  type MediaKind, type PortfolioItemType, type TeacherProfile,
} from '@r2t/contracts';
import { Alert, Button, Card, Field, ProgressBar, Select } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { acceptFor, checkFile, errorMessage, preparePhoto, uploadFile, videoDuration } from '@/shared/upload';

const PORTFOLIO_TYPES: Record<PortfolioItemType, string> = {
  LESSON_PLAN: 'Lesson plan', RESULTS: 'Student results', CERTIFICATE: 'Certificate', OTHER: 'Other',
};

/** Shared state for one upload: progress, error, and a hidden file input. */
function useUpload() {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  async function run(task: (onProgress: (f: number) => void) => Promise<void>) {
    setError(null);
    setProgress(0);
    try { await task(setProgress); } catch (err) { setError(errorMessage(err)); } finally {
      setProgress(null);
      if (input.current) input.current.value = '';
    }
  }
  return { progress, error, setError, input, run, busy: progress !== null };
}

function HiddenInput({ kind, input, onFile }: { kind: MediaKind; input: React.RefObject<HTMLInputElement | null>; onFile: (f: File) => void }) {
  return <input ref={input} type="file" accept={acceptFor(kind)} className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />;
}

function Progress({ value }: { value: number | null }) {
  return value === null ? null : <div className="flex flex-col gap-1"><ProgressBar percent={value * 100} label="Upload progress" /><span className="text-xs text-ink-muted">Uploading… {Math.round(value * 100)}%</span></div>;
}

/**
 * Photo, video and portfolio. Plain <img>/<video> on purpose: files come from storage hosts that
 * differ per environment (local API in dev, R2 in production).
 *
 * Each change saves immediately (separately from the profile form).
 */
export function ProfileFiles({ profile }: { profile: TeacherProfile }) {
  const router = useRouter();
  const done = () => router.refresh();
  return (
    <div className="flex flex-col gap-6">
      <PhotoCard profile={profile} onChange={done} />
      <VideoCard profile={profile} onChange={done} />
      <PortfolioCard profile={profile} onChange={done} />
    </div>
  );
}

function PhotoCard({ profile, onChange }: { profile: TeacherProfile; onChange: () => void }) {
  const u = useUpload();
  const onFile = (file: File) => u.run(async (p) => {
    const problem = checkFile('PROFILE_PHOTO', file);
    if (problem) throw new Error(problem);
    const photo = await preparePhoto(file); // strips location data and resizes
    const asset = await uploadFile('PROFILE_PHOTO', photo, p);
    await api.call(teacherRoutes.setPhoto, { assetId: asset.id });
    onChange();
  });
  const remove = () => u.run(async () => { await api.call(teacherRoutes.setPhoto, { assetId: null }); onChange(); });
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold text-brand-900">Profile photo</h2>
      <div className="flex items-center gap-4">
        {profile.photoUrl
          ? <img src={profile.photoUrl} alt="Your profile photo" className="h-20 w-20 rounded-full object-cover" />
          : <div aria-hidden className="flex h-20 w-20 items-center justify-center rounded-full bg-accent-50 text-xs font-bold text-accent-700">No photo</div>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" loading={u.busy} onClick={() => u.input.current?.click()}>{profile.photoUrl ? 'Change photo' : 'Add a photo'}</Button>
          {profile.photoUrl && <Button type="button" variant="ghost" disabled={u.busy} onClick={remove}>Remove</Button>}
        </div>
      </div>
      <p className="text-sm text-ink-muted">A clear, friendly head-and-shoulders photo. JPG, PNG or WebP. We remove location data before uploading.</p>
      <HiddenInput kind="PROFILE_PHOTO" input={u.input} onFile={onFile} />
      <Progress value={u.progress} />
      {u.error && <Alert>{u.error}</Alert>}
    </Card>
  );
}

function VideoCard({ profile, onChange }: { profile: TeacherProfile; onChange: () => void }) {
  const u = useUpload();
  const onFile = (file: File) => u.run(async (p) => {
    const problem = checkFile('INTRO_VIDEO', file);
    if (problem) throw new Error(problem);
    const seconds = await videoDuration(file);
    if (seconds > MAX_INTRO_VIDEO_SECONDS + 1) throw new Error(`Your video is ${Math.round(seconds)} seconds. Please keep it to ${MAX_INTRO_VIDEO_SECONDS} seconds or less.`);
    const asset = await uploadFile('INTRO_VIDEO', file, p);
    await api.call(teacherRoutes.setVideo, { assetId: asset.id });
    onChange();
  });
  const remove = () => u.run(async () => { await api.call(teacherRoutes.setVideo, { assetId: null }); onChange(); });
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold text-brand-900">Upload a video intro</h2>
      <p className="-mt-2 text-sm text-ink-muted">Up to {MAX_INTRO_VIDEO_SECONDS} seconds, max 50 MB (MP4 recommended). An uploaded video is shown instead of a YouTube/Vimeo link. Tip: Wi-Fi is cheaper for uploads.</p>
      {profile.videoUrl && <video src={profile.videoUrl} controls preload="metadata" className="aspect-video w-full rounded-card bg-brand-900" />}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" loading={u.busy} onClick={() => u.input.current?.click()}>{profile.videoUrl ? 'Replace video' : 'Upload a video'}</Button>
        {profile.videoUrl && <Button type="button" variant="ghost" disabled={u.busy} onClick={remove}>Remove</Button>}
      </div>
      <HiddenInput kind="INTRO_VIDEO" input={u.input} onFile={onFile} />
      <Progress value={u.progress} />
      {u.error && <Alert>{u.error}</Alert>}
    </Card>
  );
}

function PortfolioCard({ profile, onChange }: { profile: TeacherProfile; onChange: () => void }) {
  const u = useUpload();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<PortfolioItemType>('LESSON_PLAN');
  const [removing, setRemoving] = useState<string | null>(null);
  const full = profile.portfolio.length >= MAX_PORTFOLIO_ITEMS;

  const pick = () => {
    if (title.trim().length < 2) { u.setError('Give the file a short title first.'); return; }
    u.input.current?.click();
  };
  const onFile = (file: File) => u.run(async (p) => {
    const asset = await uploadFile('PORTFOLIO_FILE', file, p);
    await api.call(teacherRoutes.addPortfolioItem, { type, title: title.trim(), assetId: asset.id });
    setTitle('');
    onChange();
  });
  async function remove(id: string) {
    setRemoving(id);
    try { await api.call(withParams(teacherRoutes.removePortfolioItem, { itemId: id })); onChange(); }
    catch (err) { u.setError(errorMessage(err)); }
    finally { setRemoving(null); }
  }

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold text-brand-900">Portfolio</h2>
      <p className="-mt-2 text-sm text-ink-muted">Lesson plans, results, certificates. Private: never shown on your public page; schools you apply to will be able to see them.</p>
      {profile.portfolio.length > 0 && (
        <ul className="flex flex-col divide-y divide-line rounded-control border border-line">
          {profile.portfolio.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="min-w-0 font-bold text-brand underline-offset-2 hover:underline">
                <span className="block truncate">{item.title}</span>
                <span className="block text-xs font-normal text-ink-muted">{PORTFOLIO_TYPES[item.type]} · {item.mime === 'application/pdf' ? 'PDF' : 'Image'}</span>
              </a>
              <Button type="button" variant="ghost" loading={removing === item.id} onClick={() => remove(item.id)}>Remove</Button>
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="text-sm text-ink-muted">You&apos;ve added the maximum of {MAX_PORTFOLIO_ITEMS} files. Remove one to add another.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
          <Field label="Title" placeholder="e.g. SS2 Algebra lesson plan" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select label="Type" options={PortfolioItemTypeSchema.options.map((v) => ({ value: v, label: PORTFOLIO_TYPES[v] }))} value={type} onChange={(e) => setType(e.target.value as PortfolioItemType)} />
          <Button type="button" variant="outline" loading={u.busy} onClick={pick}>Add file</Button>
        </div>
      )}
      <p className="text-xs text-ink-subtle">PDF, JPG or PNG, up to 10 MB each.</p>
      <HiddenInput kind="PORTFOLIO_FILE" input={u.input} onFile={onFile} />
      <Progress value={u.progress} />
      {u.error && <Alert>{u.error}</Alert>}
    </Card>
  );
}
