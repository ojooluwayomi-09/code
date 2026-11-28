import Link from 'next/link';
import { buttonClasses } from '@r2t/ui';

export function FinalCta() {
  return (
    <section id="cta" className="bg-accent-50">
      <div className="mx-auto max-w-[860px] px-4 py-16 text-center sm:px-6">
        <h2 className="mb-3 text-[34px] font-extrabold text-brand-900">Ready when you are.</h2>
        <p className="mb-[30px] text-[17px] text-ink-muted">Join free today — it takes two minutes.</p>
        <div className="flex flex-wrap justify-center gap-3.5">
          <Link href="/sign-in?as=teacher" className={buttonClasses('primary', 'px-[34px] py-[15px]')}>Find a teaching job</Link>
          <Link href="/sign-in?as=school" className={buttonClasses('accent', 'px-[34px] py-[15px]')}>Hire a teacher</Link>
        </div>
      </div>
    </section>
  );
}
