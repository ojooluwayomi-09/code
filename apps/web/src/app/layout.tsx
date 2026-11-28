import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Ready 2 Teach — The right teacher, at the right school', template: '%s · Ready 2 Teach' },
  description: 'Ready 2 Teach connects suitable teaching applicants with verified schools in Nigeria. Free for teachers, vetted matches for schools.',
  openGraph: { type: 'website', siteName: 'Ready 2 Teach', locale: 'en_NG' },
  twitter: { card: 'summary' },
  icons: { icon: '/brand/logo.png' },
};

export const viewport: Viewport = { themeColor: '#00494b', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG">
      <head>
        <link rel="preload" href="/fonts/dm-sans-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      {/* Browser extensions (e.g. ColorZilla, Grammarly) add attributes to <body> before React loads.
          This ignores those extra attributes on this tag only; mismatches in our own markup still show. */}
      <body className="min-h-screen font-sans antialiased" suppressHydrationWarning>{children}</body>
    </html>
  );
}
