import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { MEDIA_RULES, type CreateUploadRequest, type CreateUploadResponse, type MediaAsset } from '@r2t/contracts';
import { Clock } from '../../../core/time/clock';
import { STORAGE_PORT, type StorageBucket, type StoragePort } from '../../../integrations';
import { AssetUrls } from '../infrastructure/asset-urls';
import { MediaAssetsRepository } from '../infrastructure/media-assets.repository';
import { EXTENSION_FOR_MIME, MEDIA_CONFIG } from '../media.config';
import { fileNotArrived, uploadInvalid, uploadNotFound } from '../media.errors';
import type { MediaAssetRecord } from '../media.types';

const bucketOf = (v: 'PUBLIC' | 'PRIVATE'): StorageBucket => (v === 'PUBLIC' ? 'public' : 'private');

/** Step 1: record the upload and hand the browser a direct-to-storage link. */
@Injectable()
export class CreateUploadUseCase {
  constructor(private readonly assets: MediaAssetsRepository, @Inject(STORAGE_PORT) private readonly storage: StoragePort) {}

  async execute(userId: string, req: CreateUploadRequest): Promise<CreateUploadResponse> {
    const rule = MEDIA_RULES[req.kind]; // type and size already validated by the contract schema
    const storageKey = `${req.kind.toLowerCase()}-${randomUUID()}.${EXTENSION_FOR_MIME[req.mime] ?? 'bin'}`;
    const asset = await this.assets.create({ ownerUserId: userId, kind: req.kind, visibility: rule.visibility, storageKey, mime: req.mime, sizeBytes: req.sizeBytes });
    const target = await this.storage.createUploadTarget(bucketOf(rule.visibility), storageKey, req.mime, MEDIA_CONFIG.uploadLinkTtlSeconds);
    return { assetId: asset.id, uploadUrl: target.url, method: 'PUT', headers: target.headers, expiresInSeconds: target.expiresInSeconds };
  }
}

/** Step 3: confirm the file really arrived and is within limits (presigned PUTs can't enforce size). */
@Injectable()
export class CompleteUploadUseCase {
  constructor(
    private readonly assets: MediaAssetsRepository,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    private readonly urls: AssetUrls,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string, assetId: string): Promise<MediaAsset> {
    const asset = await this.assets.findById(assetId);
    if (!asset || asset.ownerUserId !== userId || asset.status === 'DELETED') throw uploadNotFound();
    if (asset.status === 'READY') return this.view(asset); // idempotent retry

    const bucket = bucketOf(asset.visibility);
    const stored = await this.storage.head(bucket, asset.storageKey);
    if (!stored) throw fileNotArrived();
    const max = MEDIA_RULES[asset.kind].maxBytes;
    if (stored.sizeBytes === 0 || stored.sizeBytes > max) {
      await this.storage.delete(bucket, asset.storageKey);
      await this.assets.markDeleted(asset.id, this.clock.now());
      throw uploadInvalid(stored.sizeBytes === 0 ? 'The file was empty' : `File is too large (max ${Math.round(max / 1048576)} MB)`);
    }
    return this.view(await this.assets.markReady(asset.id, stored.sizeBytes, this.clock.now()));
  }

  private async view(a: MediaAssetRecord): Promise<MediaAsset> {
    return { id: a.id, kind: a.kind, mime: a.mime, sizeBytes: a.sizeBytes, url: await this.urls.for(a) };
  }
}
