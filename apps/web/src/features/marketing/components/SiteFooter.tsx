import Image from 'next/image';

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-[1080px] px-4 py-[34px] text-center sm:px-6">
        <Image src="/brand/logo.png" alt="Ready 2 Teach" width={150} height={30} className="mx-auto mb-3.5 h-[30px] w-auto" />
        <nav className="mb-2 text-[13px] font-medium">
          <a href="#teachers" className="mx-2">For Teachers</a>
          <span className="text-accent-700">•</span>
          <a href="#schools" className="mx-2">For Schools</a>
          <span className="text-accent-700">•</span>
          <a href="https://www.schoolscompass.com.ng" className="mx-2">SchoolsCompass</a>
        </nav>
        <p className="text-[13px] text-ink-subtle">© {new Date().getFullYear()} Ready 2 Teach. An initiative of SchoolsCompass.</p>
      </div>
    </footer>
  );
}
