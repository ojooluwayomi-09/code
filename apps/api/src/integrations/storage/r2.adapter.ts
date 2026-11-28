import { presignUrl } from './sigv4';
import type { StorageBucket, StoragePort, UploadTarget } from './storage.port';

export interface R2Options {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBucket: string;
  privateBucket: string;
  /** Public domain connected to the public bucket, e.g. https://media.ready2teach.ng */
  publicBaseUrl: string;
}

/**
 * Cloudflare R2. The browser uploads straight to R2 with a presigned PUT.
 * Set CORS on both buckets to allow PUT from the site origin with the Content-Type header
 * (docs/playbooks/deploy-hostinger.md).
 */
export class R2StorageAdapter implements StoragePort {
  private readonly endpoint: string;

  constructor(private readonly o: R2Options, private readonly now: () => Date = () => new Date()) {
    this.endpoint = `https://${o.accountId}.r2.cloudflarestorage.com`;
  }

  private bucketName(b: StorageBucket): string {
    return b === 'public' ? this.o.publicBucket : this.o.privateBucket;
  }

  private sign(method: 'GET' | 'PUT' | 'HEAD' | 'DELETE', b: StorageBucket, key: string, expires: number, signedHeaders?: Record<string, string>) {
    return presignUrl({
      method, endpoint: this.endpoint, path: `/${this.bucketName(b)}/${key}`, region: 'auto',
      accessKeyId: this.o.accessKeyId, secretAccessKey: this.o.secretAccessKey, expiresInSeconds: expires, now: this.now(), signedHeaders,
    });
  }

  async createUploadTarget(bucket: StorageBucket, key: string, mime: string, expiresInSeconds: number): Promise<UploadTarget> {
    return { url: this.sign('PUT', bucket, key, expiresInSeconds, { 'content-type': mime }), headers: { 'content-type': mime }, expiresInSeconds };
  }

  async head(bucket: StorageBucket, key: string): Promise<{ sizeBytes: number } | null> {
    const res = await fetch(this.sign('HEAD', bucket, key, 60), { method: 'HEAD', signal: AbortSignal.timeout(10_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`R2 HEAD failed with HTTP ${res.status}`);
    return { sizeBytes: Number(res.headers.get('content-length') ?? 0) };
  }

  publicUrl(key: string): string {
    return `${this.o.publicBaseUrl.replace(/\/$/, '')}/${key}`;
  }

  async createDownloadUrl(key: string, expiresInSeconds: number): Promise<string> {
    return this.sign('GET', 'private', key, expiresInSeconds);
  }

  async delete(bucket: StorageBucket, key: string): Promise<void> {
    const res = await fetch(this.sign('DELETE', bucket, key, 60), { method: 'DELETE', signal: AbortSignal.timeout(10_000) });
    if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE failed with HTTP ${res.status}`);
  }
}
