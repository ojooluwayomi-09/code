import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-10">
      <Link href="/" className="mb-10" aria-label="Ready 2 Teach home">
        <Image src="/brand/logo.png" alt="Ready 2 Teach" width={190} height={38} className="h-[38px] w-auto" priority />
      </Link>
      {children}
    </div>
  );
}
