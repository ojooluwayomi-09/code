import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/features/marketing';

export const metadata: Metadata = { title: 'Privacy Policy' };

// TODO(legal): replace with the reviewed Privacy Policy before launch (NDPA 2023).
export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[760px] px-4 py-16">
        <h1 className="mb-4 text-3xl font-extrabold text-brand-900">Privacy Policy</h1>
        <p className="text-ink-muted">This page is being prepared and will be published before launch.</p>
      </main>
      <SiteFooter />
    </>
  );
}
