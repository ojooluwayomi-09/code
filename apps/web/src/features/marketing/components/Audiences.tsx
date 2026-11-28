import Link from 'next/link';

const AUDIENCES = [
  {
    id: 'teachers', title: 'For Teachers', border: 'border-t-brand', tick: 'text-brand', cta: 'Create your profile →', href: '/sign-in?as=teacher',
    points: ['Free to join and free to apply', 'Only suitable roles ever reach you', 'Verified schools — no surprises on day one'],
  },
  {
    id: 'schools', title: 'For Schools', border: 'border-t-accent', tick: 'text-accent-700', cta: 'Hire your next teacher →', href: '/sign-in?as=school',
    points: ['Shortlists of vetted, genuinely suitable applicants', 'Post once — matching keeps working for you', 'Good ratings from teachers build your reputation'],
  },
] as const;

export function Audiences() {
  return (
    <section className="mx-auto flex max-w-[1080px] flex-wrap justify-center gap-5 px-4 pt-14 pb-7 sm:px-6">
      {AUDIENCES.map((a) => (
        <div key={a.id} id={a.id} className={`max-w-[470px] flex-[1_1_320px] rounded-card border border-line border-t-[5px] ${a.border} bg-surface px-7 py-8`}>
          <h2 className="mb-[18px] text-[22px] font-extrabold text-brand-900">{a.title}</h2>
          <ul className="space-y-2.5 text-[15px] leading-[1.75]">
            {a.points.map((p) => (
              <li key={p}><span className={`mr-2.5 font-extrabold ${a.tick}`}>✓</span>{p}</li>
            ))}
          </ul>
          <Link href={a.href} className={`mt-[18px] inline-block text-[15px] font-extrabold ${a.tick}`}>{a.cta}</Link>
        </div>
      ))}
    </section>
  );
}
