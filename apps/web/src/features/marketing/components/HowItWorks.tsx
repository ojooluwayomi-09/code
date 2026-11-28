const STEPS = [
  { title: 'Create your profile', body: 'Tell us your subject, your experience, and the kind of school where you do your best work.' },
  { title: 'Get matched on fit', body: 'We look at curriculum, location and school culture — not just who posted a vacancy first.' },
  { title: 'Teach with confidence', body: "Walk in prepared — every school is verified and rated by the teachers who've worked there." },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-[1080px] px-4 pt-[84px] pb-7 text-center sm:px-6">
      <h2 className="mb-2.5 text-[32px] font-extrabold text-brand-900">How it works</h2>
      <p className="mb-11 text-base text-ink-muted">Three steps. No noise.</p>
      <ol className="flex flex-wrap justify-center gap-[18px]">
        {STEPS.map((step, i) => (
          <li key={step.title} className="max-w-[330px] flex-[1_1_250px] rounded-card border border-line bg-surface px-6 py-[30px]">
            <span className="mx-auto mb-4 flex h-[46px] w-[46px] items-center justify-center rounded-full bg-accent-50 text-[19px] font-extrabold text-accent-700">{i + 1}</span>
            <h3 className="mb-2.5 text-lg font-extrabold text-brand-900">{step.title}</h3>
            <p className="text-[15px] leading-relaxed text-ink-muted">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
