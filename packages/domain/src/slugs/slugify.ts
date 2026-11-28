/**
 * URL-safe slug for public pages, e.g. "Chiamaka Ọ̀kọ́ (B.Ed)" → "chiamaka-oko-bed".
 * Accents/tone marks are stripped so Yoruba/Igbo names stay readable in links.
 * The caller adds a short random suffix to keep slugs unique.
 */
export function slugify(input: string, maxLength = 40): string {
  const slug = input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, maxLength)
    .replace(/-+$/, '');
  return slug || 'profile';
}
