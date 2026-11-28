import { z } from 'zod';

export const MediaKind = {
  PROFILE_PHOTO: 'PROFILE_PHOTO',
  INTRO_VIDEO: 'INTRO_VIDEO',
  PORTFOLIO_FILE: 'PORTFOLIO_FILE',
  SCHOOL_DOCUMENT: 'SCHOOL_DOCUMENT',
  /** ID, degree or TRCN certificate. Seen only by the reviewing team; deleted 90 days after the decision. */
  VERIFICATION_DOCUMENT: 'VERIFICATION_DOCUMENT',
} as const;
export type MediaKind = (typeof MediaKind)[keyof typeof MediaKind];
export const MediaKindSchema = z.enum(Object.values(MediaKind) as [MediaKind, ...MediaKind[]]);

const MB = 1024 * 1024;

/**
 * What each kind of upload may be. Used by the web (check before uploading) and the API (enforce).
 * PUBLIC files can appear on public pages; PRIVATE files are only ever served via short-lived links.
 */
export const MEDIA_RULES: Record<MediaKind, { mimes: readonly string[]; maxBytes: number; visibility: 'PUBLIC' | 'PRIVATE'; label: string }> = {
  PROFILE_PHOTO: { mimes: ['image/jpeg', 'image/png', 'image/webp'], maxBytes: 5 * MB, visibility: 'PUBLIC', label: 'Profile photo' },
  INTRO_VIDEO: { mimes: ['video/mp4', 'video/webm', 'video/quicktime'], maxBytes: 50 * MB, visibility: 'PUBLIC', label: 'Video intro' },
  PORTFOLIO_FILE: { mimes: ['application/pdf', 'image/jpeg', 'image/png'], maxBytes: 10 * MB, visibility: 'PRIVATE', label: 'Portfolio file' },
  SCHOOL_DOCUMENT: { mimes: ['application/pdf', 'image/jpeg', 'image/png'], maxBytes: 10 * MB, visibility: 'PRIVATE', label: 'School document' },
  VERIFICATION_DOCUMENT: { mimes: ['application/pdf', 'image/jpeg', 'image/png'], maxBytes: 10 * MB, visibility: 'PRIVATE', label: 'Verification document' },
};

/** Intro videos are capped at 60 seconds (checked in the browser before upload). */
export const MAX_INTRO_VIDEO_SECONDS = 60;

export const CreateUploadRequestSchema = z
  .object({
    kind: MediaKindSchema,
    mime: z.string(),
    sizeBytes: z.number().int().positive(),
  })
  .superRefine((r, ctx) => {
    const rule = MEDIA_RULES[r.kind];
    if (!rule.mimes.includes(r.mime)) ctx.addIssue({ code: 'custom', path: ['mime'], message: `This file type isn't allowed for ${rule.label.toLowerCase()}` });
    if (r.sizeBytes > rule.maxBytes) ctx.addIssue({ code: 'custom', path: ['sizeBytes'], message: `File is too large (max ${Math.round(rule.maxBytes / MB)} MB)` });
  });
export type CreateUploadRequest = z.infer<typeof CreateUploadRequestSchema>;

/** Where to send the file: the browser PUTs it straight to storage with these headers. */
export const CreateUploadResponseSchema = z.object({
  assetId: z.string(),
  uploadUrl: z.string(),
  method: z.literal('PUT'),
  headers: z.record(z.string(), z.string()),
  expiresInSeconds: z.number().int(),
});
export type CreateUploadResponse = z.infer<typeof CreateUploadResponseSchema>;

export const MediaAssetSchema = z.object({
  id: z.string(),
  kind: MediaKindSchema,
  mime: z.string(),
  sizeBytes: z.number().int(),
  /** Public URL, or a short-lived link for private files. */
  url: z.string(),
});
export type MediaAsset = z.infer<typeof MediaAssetSchema>;
