'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import {
  INTERVIEW_MODE_LABELS, interviewCalendarPath, interviewRoutes, withParams, type Interview, type InterviewMode, type ProposeInterview,
} from '@r2t/contracts';
import { Alert, Badge, Button, Card, Field, Select, TextArea } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { formatInterviewTime, lagosToIso } from '../format';

const MODES = (Object.keys(INTERVIEW_MODE_LABELS) as InterviewMode[]).map((m) => ({ value: m, label: INTERVIEW_MODE_LABELS[m] }));
const DURATIONS = [30, 45, 60, 90].map((m) => ({ value: String(m), label: `${m} minutes` }));
const fail = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');

/**
 * The interview for one application. School: offer times, see the booking, cancel. Teacher: pick a time,
 * add it to a calendar, cancel. The API decides what each person may do (canPropose / canBook / canCancel).
 */
export function InterviewCard({ applicationId, as }: { applicationId: string; as: 'SCHOOL' | 'TEACHER' }) {
  const [state, setState] = useState<{ interview: Interview | null; canPropose: boolean } | null>(null);
  const [proposing, setProposing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api.call(withParams(interviewRoutes.forApplication, { applicationId })).then(setState).catch(() => setState({ interview: null, canPropose: false })), [applicationId]);
  useEffect(() => { void load(); }, [load]);

  if (!state) return null;
  const i = state.interview;
  if (!i && !state.canPropose) return null; // nothing to show yet (e.g. teacher before any times are offered)

  async function act(fn: () => Promise<unknown>) {
    setError(null);
    try { await fn(); setProposing(false); await load(); } catch (err) { setError(fail(err)); }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-brand-900">Interview</h2>
        {i && <Badge tone={i.status === 'BOOKED' ? 'success' : i.status === 'CANCELLED' ? 'neutral' : 'warning'}>{i.status === 'BOOKED' ? 'Booked' : i.status === 'CANCELLED' ? 'Cancelled' : as === 'TEACHER' ? 'Pick a time' : 'Waiting for the teacher'}</Badge>}
      </div>

      {i && i.status !== 'CANCELLED' && (
        <p className="text-sm text-ink-muted">{INTERVIEW_MODE_LABELS[i.mode]} · {i.durationMinutes} min{i.location ? ` · ${i.location}` : ''}</p>
      )}
      {i?.notes && i.status !== 'CANCELLED' && <p className="whitespace-pre-line text-sm text-ink">{i.notes}</p>}

      {i?.status === 'BOOKED' && i.bookedStartsAt && (
        <div className="flex flex-col gap-2">
          <p className="text-lg font-extrabold text-ink">{formatInterviewTime(i.bookedStartsAt)} <span className="text-sm font-normal text-ink-muted">(Lagos time)</span></p>
          <a href={interviewCalendarPath(i.id)} className="text-sm font-bold text-brand underline">Add to calendar</a>
        </div>
      )}

      {i?.status === 'PROPOSED' && (
        <ul className="flex flex-col gap-2">
          {i.slots.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-3 py-2 text-sm">
              <span className="font-bold text-ink">{formatInterviewTime(s.startsAt)}</span>
              {i.canBook && <Button type="button" variant="accent" className="px-3 py-1.5 text-sm" onClick={() => act(() => api.call(withParams(interviewRoutes.book, { interviewId: i.id }), { slotId: s.id }))}>Choose</Button>}
            </li>
          ))}
        </ul>
      )}

      {i?.status === 'CANCELLED' && (
        <p className="text-sm text-ink-muted">Cancelled by {i.cancelledBy === as ? 'you' : as === 'SCHOOL' ? 'the teacher' : 'the school'}{i.cancelReason ? `: ${i.cancelReason}` : ''}.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {(i?.canPropose ?? state.canPropose) && !proposing && (
          <Button type="button" variant={i ? 'outline' : 'accent'} className="px-4 py-2 text-sm" onClick={() => setProposing(true)}>{i && i.status === 'PROPOSED' ? 'Change times' : 'Offer interview times'}</Button>
        )}
        {i?.canCancel && (
          <Button type="button" variant="ghost" className="px-4 py-2 text-sm" onClick={() => {
            const reason = window.prompt('Cancel this interview? You can add a short reason (optional):');
            if (reason !== null) void act(() => api.call(withParams(interviewRoutes.cancel, { interviewId: i.id }), { reason: reason || undefined }));
          }}>Cancel interview</Button>
        )}
      </div>

      {proposing && <ProposeForm onCancel={() => setProposing(false)} onSubmit={(body) => act(() => api.call(withParams(interviewRoutes.propose, { applicationId }), body))} />}
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}

function ProposeForm({ onSubmit, onCancel }: { onSubmit: (b: ProposeInterview) => Promise<void>; onCancel: () => void }) {
  const [mode, setMode] = useState<InterviewMode>('IN_PERSON');
  const [duration, setDuration] = useState('30');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState([{ date: '', time: '10:00' }]);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await onSubmit({
      mode, durationMinutes: Number(duration), location: location.trim() || undefined, notes: notes.trim() || undefined,
      slots: slots.filter((s) => s.date && s.time).map((s) => lagosToIso(s.date, s.time)),
    });
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-control bg-canvas p-4" noValidate>
      <p className="text-sm font-bold text-ink">Offer up to 5 times (Lagos time). The teacher picks one.</p>
      {slots.map((s, idx) => (
        <div key={idx} className="grid grid-cols-[1fr_120px_auto] items-end gap-2">
          <Field label={idx === 0 ? 'Date' : ''} aria-label={`Date ${idx + 1}`} type="date" value={s.date} onChange={(e) => setSlots(slots.map((x, j) => (j === idx ? { ...x, date: e.target.value } : x)))} />
          <Field label={idx === 0 ? 'Time' : ''} aria-label={`Time ${idx + 1}`} type="time" value={s.time} onChange={(e) => setSlots(slots.map((x, j) => (j === idx ? { ...x, time: e.target.value } : x)))} />
          {slots.length > 1 ? <button type="button" className="pb-3 text-sm font-bold text-brand" onClick={() => setSlots(slots.filter((_, j) => j !== idx))}>Remove</button> : <span />}
        </div>
      ))}
      {slots.length < 5 && <button type="button" className="self-start text-sm font-bold text-brand hover:underline" onClick={() => setSlots([...slots, { date: '', time: '10:00' }])}>+ Add another time</button>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="How" options={MODES} value={mode} onChange={(e) => setMode(e.target.value as InterviewMode)} />
        <Select label="Length" options={DURATIONS} value={duration} onChange={(e) => setDuration(e.target.value)} />
      </div>
      {mode !== 'PHONE' && <Field label={mode === 'VIDEO' ? 'Meeting link' : 'Address'} placeholder={mode === 'VIDEO' ? 'https://meet.google.com/…' : 'e.g. 12 Allen Avenue, Ikeja'} value={location} onChange={(e) => setLocation(e.target.value)} />}
      <TextArea label="Notes for the teacher (optional)" rows={2} maxLength={1000} placeholder="e.g. Please prepare a 10-minute demo lesson on fractions." value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex gap-2">
        <Button type="submit" loading={busy}>Send times</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
