'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '@r2t/api-client';
import { messagingRoutes, withParams, withQuery, type Conversation, type Message } from '@r2t/contracts';
import { Alert, Button, Card, cx } from '@r2t/ui';
import { ReportButton } from '@/features/moderation';
import { api } from '@/shared/api/browser';

const POLL_MS = 5_000;
const time = new Intl.DateTimeFormat('en-NG', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });

/**
 * A chat that refreshes every few seconds while the page is open (decision 14), and pauses when the
 * tab is hidden to save data. Before the interview stage, phone numbers and emails are hidden.
 */
export function ConversationView({ initial }: { initial: Conversation }) {
  const [messages, setMessages] = useState<Message[]>(initial.messages);
  const [canSend, setCanSend] = useState(initial.canSend);
  const [masks, setMasks] = useState(initial.masksContacts);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const latest = useRef<string | undefined>(initial.messages.at(-1)?.at);

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);

  useEffect(() => {
    let stopped = false;
    async function tick() {
      if (document.hidden) return;
      try {
        const r = await api.call(withQuery(withParams(messagingRoutes.poll, { conversationId: initial.id }), { after: latest.current }));
        if (stopped) return;
        if (r.messages.length) {
          latest.current = r.messages.at(-1)!.at;
          setMessages((prev) => [...prev, ...r.messages.filter((m) => !prev.some((p) => p.id === m.id))]);
        }
        setCanSend(r.canSend);
        setMasks(r.masksContacts);
      } catch { /* try again on the next tick */ }
    }
    const t = setInterval(() => void tick(), POLL_MS);
    return () => { stopped = true; clearInterval(t); };
  }, [initial.id]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const m = await api.call(withParams(messagingRoutes.send, { conversationId: initial.id }), { body });
      latest.current = m.at;
      setMessages((prev) => [...prev, m]);
      setBody('');
      if (m.masked) setError('We hid a phone number or email in your message. Contact details can be shared once the school invites you to interview.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Not sent. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      {masks && canSend && (
        <p className="rounded-control bg-canvas px-3 py-2 text-xs text-ink-muted">To keep everyone safe, phone numbers and emails are hidden in messages until the interview stage.</p>
      )}
      <ol className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto" aria-label="Messages">
        {messages.length === 0 && <li className="text-sm text-ink-muted">No messages yet. Say hello.</li>}
        {messages.map((m) => (
          <li key={m.id} className={cx('flex flex-col gap-1', m.fromMe ? 'items-end' : 'items-start')}>
            <p className={cx('max-w-[85%] whitespace-pre-line rounded-card px-4 py-2 text-sm', m.removed ? 'border-2 border-dashed border-line italic text-ink-subtle' : m.fromMe ? 'bg-brand text-white' : 'bg-canvas text-ink')}>{m.body}</p>
            <div className={cx('flex flex-wrap items-center gap-2 text-[11px] text-ink-subtle', m.fromMe ? 'justify-end' : 'justify-start')}>
              {m.fromMe ? 'You' : initial.counterpart.name} · {time.format(new Date(m.at))}
              {/* Only messages from the other side can be reported (not your own, nor your own team's). */}
              {m.side !== initial.mySide && !m.removed && <ReportButton targetType="MESSAGE" target={m.id} className="text-[11px]" />}
            </div>
          </li>
        ))}
        <div ref={bottom} />
      </ol>
      {canSend ? (
        <form onSubmit={send} className="flex flex-col gap-2" noValidate>
          <label htmlFor="msg" className="sr-only">Message</label>
          <textarea
            id="msg" rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message…"
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void send(e); }}
            className="w-full rounded-control border-2 border-line bg-surface px-3 py-2 text-ink focus:border-brand focus:outline-none"
          />
          {error && <Alert tone={error.startsWith('We hid') ? 'info' : undefined}>{error}</Alert>}
          <div className="flex justify-end"><Button type="submit" loading={busy} disabled={!body.trim()}>Send</Button></div>
        </form>
      ) : (
        <p className="rounded-control bg-canvas px-3 py-2 text-sm text-ink-muted">This application has ended, so the conversation is read-only.</p>
      )}
    </Card>
  );
}
