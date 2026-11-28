import Link from 'next/link';
import { buttonClasses } from '@r2t/ui';

export function Hero() {
  return (
    <section className="mx-auto max-w-[1080px] px-4 pt-[72px] pb-7 text-center sm:px-6">
      <p className="mb-[18px] text-xs font-bold uppercase tracking-[2.5px] text-accent-700">An initiative of SchoolsCompass</p>
      <h1 className="mx-auto mb-5 max-w-[760px] text-[clamp(32px,8.6vw,46px)] leading-[1.12] font-extrabold text-brand-900">
        The right teacher,<br />at the right school.
      </h1>
      <p className="mx-auto mb-8 max-w-[600px] text-lg leading-relaxed text-ink-muted">
        Ready&nbsp;2&nbsp;Teach connects suitable teaching applicants with verified schools — so hiring feels less like a gamble, and more like a guide.
      </p>
      <div className="mb-[22px] flex flex-wrap justify-center gap-3.5">
        <Link href="/sign-in?as=teacher" className={buttonClasses('primary', 'px-8 py-[15px]')}>Find a teaching job</Link>
        <Link href="/sign-in?as=school" className={buttonClasses('outline', 'px-8 py-[15px]')}>Hire a teacher</Link>
      </div>
      <p className="text-sm text-ink-muted">Free for teachers&nbsp;&nbsp;•&nbsp;&nbsp;Every school verified</p>
    </section>
  );
}
