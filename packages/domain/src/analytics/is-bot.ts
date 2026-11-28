/** Crawlers and link-preview fetchers (Google, WhatsApp, Facebook…) must not inflate view counts. */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python-requests|headless|lighthouse/i;

export const isBot = (userAgent: string | null | undefined): boolean => !userAgent || BOT.test(userAgent);
