import Image from 'next/image';
import Link from 'next/link';

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
        <Link href="/" className="order-1" aria-label="Ready 2 Teach home">
          <Image src="/brand/logo.png" alt="Ready 2 Teach" width={190} height={38} priority className="h-[38px] w-auto" />
        </Link>
        <Link href="/sign-in" className="order-2 ml-auto rounded-[9px] bg-accent px-5 py-2.5 text-[15px] font-bold text-on-accent">
          Get Started
        </Link>
        <nav className="order-3 flex flex-auto flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-[15px] font-medium">
          <Link href="/jobs">Find jobs</Link>
          <Link href="/#teachers">For Teachers</Link>
          <Link href="/#schools">For Schools</Link>
          <Link href="/#how">How it works</Link>
        </nav>
      </div>
    </header>
  );
}
