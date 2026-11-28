/** PUBLIC files may be linked from public pages; PRIVATE files only via short-lived links. */
export type StorageBucket = 'public' | 'private';

export interface UploadTarget {
  url: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
}

/** Anywhere files can live (local disk in development, Cloudflare R2 in production). */
export interface StoragePort {
  /** A URL the browser can PUT the file to directly. */
  createUploadTarget(bucket: StorageBucket, key: string, mime: string, expiresInSeconds: number): Promise<UploadTarget>;
  /** Size of a stored object, or null if it doesn't exist. */
  head(bucket: StorageBucket, key: string): Promise<{ sizeBytes: number } | null>;
  /** Stable URL for a public file. */
  publicUrl(key: string): string;
  /** Short-lived URL for a private file. */
  createDownloadUrl(key: string, expiresInSeconds: number): Promise<string>;
  delete(bucket: StorageBucket, key: string): Promise<void>;
}
export const STORAGE_PORT = Symbol('STORAGE_PORT');
