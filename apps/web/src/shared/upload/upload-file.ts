'use client';
import { ApiError } from '@r2t/api-client';
import { MEDIA_RULES, mediaRoutes, withParams, type MediaAsset, type MediaKind } from '@r2t/contracts';
import { api } from '@/shared/api/browser';

const MB = 1024 * 1024;

/** A friendly reason the file can't be uploaded, or null if it's fine. Mirrors the API's checks. */
export function checkFile(kind: MediaKind, file: Blob): string | null {
  const rule = MEDIA_RULES[kind];
  if (!rule.mimes.includes(file.type)) return `That file type isn't allowed. Use ${describeTypes(rule.mimes)}.`;
  if (file.size > rule.maxBytes) return `That file is too large. The limit is ${Math.round(rule.maxBytes / MB)} MB.`;
  if (file.size === 0) return 'That file is empty.';
  return null;
}

/** The `accept` attribute for a file input. */
export const acceptFor = (kind: MediaKind) => MEDIA_RULES[kind].mimes.join(',');

function describeTypes(mimes: readonly string[]): string {
  const names = [...new Set(mimes.map((m) => ({ 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'video/mp4': 'MP4', 'video/webm': 'WebM', 'video/quicktime': 'MOV' })[m] ?? m))];
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0]!;
}

/**
 * Upload in three steps: ask the API for a link, PUT the file straight to storage, confirm.
 * Returns the completed asset; attach it with the feature's own endpoint (e.g. setPhoto).
 */
export async function uploadFile(kind: MediaKind, file: Blob, onProgress?: (fraction: number) => void): Promise<MediaAsset> {
  const problem = checkFile(kind, file);
  if (problem) throw new Error(problem);
  const target = await api.call(mediaRoutes.createUpload, { kind, mime: file.type, sizeBytes: file.size });
  await put(target.uploadUrl, target.headers, file, onProgress);
  return api.call(withParams(mediaRoutes.completeUpload, { assetId: target.assetId }));
}

/** XHR rather than fetch so we can show upload progress on slow connections. */
function put(url: string, headers: Record<string, string>, file: Blob, onProgress?: (f: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('Upload failed. Please try again.')));
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'));
    xhr.send(file);
  });
}

export const errorMessage = (err: unknown): string =>
  err instanceof ApiError || err instanceof Error ? err.message : 'Something went wrong. Please try again.';
