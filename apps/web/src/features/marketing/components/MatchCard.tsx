/** Illustrative example only — names are fictional. */
export function MatchCard() {
  return (
    <div className="mx-auto mt-8 max-w-[860px] px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-center gap-5 rounded-[18px] border border-line bg-surface px-6 py-7 shadow-float">
        <div className="max-w-[300px] flex-[1_1_240px] rounded-[13px] border border-line px-[18px] py-4 text-left">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[1.8px] text-ink-muted">Teacher</p>
          <p className="text-[17px] font-extrabold text-brand-900">Amara O.</p>
          <p className="my-1 mb-2 text-sm text-ink-muted">Mathematics • 6 years • Ikeja</p>
          <p className="text-[13px] font-bold text-brand">✓&nbsp; Profile verified</p>
        </div>
        <div aria-hidden className="text-[26px] font-extrabold text-accent">→</div>
        <div className="max-w-[300px] flex-[1_1_240px] rounded-[13px] border border-line px-[18px] py-4 text-left">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[1.8px] text-ink-muted">School</p>
          <p className="text-[17px] font-extrabold text-brand-900">Example College, Lagos</p>
          <p className="my-1 mb-2 text-sm text-ink-muted">Verified profile • Teacher reviewed</p>
          <p className="text-[13px] font-bold text-accent-700">★&nbsp; 4.9 reputation score</p>
        </div>
      </div>
    </div>
  );
}
