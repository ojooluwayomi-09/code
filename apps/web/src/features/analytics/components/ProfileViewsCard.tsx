import type { TeacherViewStats } from '@r2t/contracts';
import { Card } from '@r2t/ui';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Your profile was viewed 12 times this week, by 3 schools this month." */
export function ProfileViewsCard({ stats }: { stats: TeacherViewStats }) {
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-sm font-bold uppercase tracking-[1px] text-ink-muted">Profile views</h2>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div><dt className="text-xs text-ink-muted">Last 7 days</dt><dd className="text-2xl font-extrabold text-brand-900">{stats.last7Days}</dd></div>
        <div><dt className="text-xs text-ink-muted">Last 30 days</dt><dd className="text-2xl font-extrabold text-brand-900">{stats.last30Days}</dd></div>
        <div><dt className="text-xs text-ink-muted">Schools, 30 days</dt><dd className="text-2xl font-extrabold text-accent-700">{stats.schoolsLast30Days}</dd></div>
      </dl>
      <p className="text-xs text-ink-subtle">
        {stats.schoolsLast30Days > 0
          ? `${plural(stats.schoolsLast30Days, 'school', 'schools')} looked at your profile this month.`
          : 'A photo, video and full profile help schools notice you.'} Each person counts once a day.
      </p>
    </Card>
  );
}
