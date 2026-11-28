'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '@r2t/api-client';
import { identityRoutes, type ChooseRolesRequest } from '@r2t/contracts';
import { Alert, Button, Card, cx } from '@r2t/ui';
import { api } from '@/shared/api/browser';
import { homeFor } from '@/shared/auth/home-for';

type SelectableRole = ChooseRolesRequest['roles'][number];

const OPTIONS: { role: SelectableRole; title: string; body: string }[] = [
  { role: 'TEACHER', title: "I'm a teacher", body: 'Build your profile, get matched to schools, apply for jobs.' },
  { role: 'SCHOOL_MEMBER', title: 'I hire for a school', body: 'Post jobs, discover verified teachers, manage applicants.' },
  { role: 'BUYER', title: "I'm a parent / buying lessons", body: 'Book crash courses, clubs and home lessons from teachers.' },
];

export function ChooseRoles({ preselect }: { preselect?: SelectableRole }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<SelectableRole>>(new Set(preselect ? [preselect] : []));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (role: SelectableRole) =>
    setSelected((prev) => { const next = new Set(prev); if (next.has(role)) next.delete(role); else next.add(role); return next; });

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const user = await api.call(identityRoutes.chooseRoles, { roles: [...selected] });
      router.replace(homeFor(user.roles));
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="w-full max-w-lg p-8">
      <h1 className="mb-2 text-2xl font-extrabold text-brand-900">How will you use Ready 2 Teach?</h1>
      <p className="mb-6 text-ink-muted">Pick one or more. You can change this later.</p>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      <fieldset className="mb-6 flex flex-col gap-3">
        <legend className="sr-only">Your roles</legend>
        {OPTIONS.map((o) => (
          <label key={o.role} className={cx('flex cursor-pointer items-start gap-3 rounded-control border-2 p-4', selected.has(o.role) ? 'border-brand bg-accent-50' : 'border-line')}>
            <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={selected.has(o.role)} onChange={() => toggle(o.role)} />
            <span><span className="block font-bold text-brand-900">{o.title}</span><span className="text-sm text-ink-muted">{o.body}</span></span>
          </label>
        ))}
      </fieldset>
      <Button onClick={save} loading={busy} disabled={selected.size === 0} fullWidth>Continue</Button>
    </Card>
  );
}
