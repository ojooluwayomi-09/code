import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/** Public pages are indexable; signed-in areas and the API are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/teacher/', '/school/', '/account', '/onboarding/', '/sign-in', '/api/'] },
    host: SITE,
  };
}
