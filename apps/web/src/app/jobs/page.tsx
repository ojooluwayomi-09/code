import type { Metadata } from 'next';
import Link from 'next/link';
import { LAUNCH_STATE, LGAS, SUBJECTS, SchoolLevel, withQuery, jobRoutes } from '@r2t/contracts';
import { buttonClasses } from '@r2t/ui';
import { SiteFooter, SiteHeader } from '@/features/marketing';
import { JobCard } from '@/features/jobs';
import { getPublicJobs } from '@/features/jobs/server';
import { levelLabel, stateName } from '@/shared/lib/format';

export const metadata: Metadata = {
  title: `Teaching jobs in ${stateName(LAUNCH_STATE)}`,
  description: 'Open teaching jobs at schools in Lagos, with the salary shown on every job.',
  alternates: { canonical: '/jobs' },
};

type Search = { subjectCode?: string; level?: string; lga?: string; cursor?: string };
const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const SELECT = 'w-full rounded-control border-2 border-line bg-surface px-3 py-2.5 text-ink focus:border-brand focus:outline-none';

/** Public jobs board. Filters are a plain GET form, so they work without JavaScript and every result page has a shareable URL. */
export default async function JobsBoardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q: Search = { subjectCode: pick(sp.subjectCode), level: pick(sp.level), lga: pick(sp.lga), cursor: pick(sp.cursor) };
  const page = await getPublicJobs(q).catch(() => ({ items: [], nextCursor: null }));
  const nextHref = page.nextCursor ? withQuery(jobRoutes.publicList, { ...q, cursor: page.nextCursor }).path.replace(jobRoutes.publicList.path, '/jobs') : null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[960px] flex-col gap-6 px-4 py-10 sm:px-6">
        <div>
          <h1 className="text-[28px] font-extrabold text-brand-900">Teaching jobs in {stateName(LAUNCH_STATE)}</h1>
          <p className="text-ink-muted">Every job shows the salary. Schools marked ✓ have been verified.</p>
        </div>
        <form method="get" className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <label className="flex flex-col gap-1 text-sm font-bold text-ink">Subject
            <select name="subjectCode" defaultValue={q.subjectCode ?? ''} className={SELECT}>
              <option value="">Any subject</option>
              {SUBJECTS.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold text-ink">Level
            <select name="level" defaultValue={q.level ?? ''} className={SELECT}>
              <option value="">Any level</option>
              {Object.values(SchoolLevel).map((l) => <option key={l} value={l}>{levelLabel(l)}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold text-ink">LGA
            <select name="lga" defaultValue={q.lga ?? ''} className={SELECT}>
              <option value="">Anywhere in {stateName(LAUNCH_STATE)}</option>
              {(LGAS[LAUNCH_STATE] ?? []).map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          <button type="submit" className={buttonClasses('primary', 'px-5 py-2.5')}>Search</button>
        </form>

        {page.items.length === 0 ? (
          <p className="rounded-card bg-surface p-6 text-ink-muted">No open jobs match yet. New jobs are added every week, so check back soon.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {page.items.map((j) => <li key={j.slug}><JobCard job={j} /></li>)}
          </ul>
        )}
        {nextHref && <div><Link href={nextHref} className={buttonClasses('outline', 'px-5 py-2.5')}>More jobs</Link></div>}
      </main>
      <SiteFooter />
    </>
  );
}
