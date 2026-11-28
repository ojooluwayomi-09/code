'use client';

import { useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { applicationRoutes, withParams, type ApplicationNote } from '@r2t/contracts';
import { Alert, Button, Card, TextArea } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { formatDate } from '@/shared/lib/format';

/** Private notes for the school team. The teacher never sees these. */
export function NotesPanel({ applicationId, initial }: { applicationId: string; initial: ApplicationNote[] }) {
  const [notes, setNotes] = useState(initial);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setNotes((await api.call(withParams(applicationRoutes.addNote, { applicationId }), { body })).notes);
      setBody('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the note.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-extrabold text-brand-900">Team notes <span className="text-sm font-normal text-ink-muted">(private)</span></h2>
      {notes.length > 0 && (
        <ul className="flex flex-col gap-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-control bg-canvas px-3 py-2 text-sm">
              <p className="whitespace-pre-line text-ink">{n.body}</p>
              <p className="mt-1 text-xs text-ink-subtle">{n.mine ? 'You' : 'Team member'} • {formatDate(n.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}
      <TextArea label="Add a note" maxLength={2000} rows={2} value={body} onChange={(e) => setBody(e.target.value)} />
      {error && <Alert>{error}</Alert>}
      <div><Button type="button" variant="outline" className="px-4 py-2 text-sm" loading={busy} disabled={!body.trim()} onClick={add}>Save note</Button></div>
    </Card>
  );
}
