/** Tunables for uploads (PROJECT_STRUCTURE.md, R8). File-type and size rules live in contracts (MEDIA_RULES). */
export const MEDIA_CONFIG = {
  uploadLinkTtlSeconds: 15 * 60,
  privateLinkTtlSeconds: 10 * 60,
} as const;

export const EXTENSION_FOR_MIME: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
};
