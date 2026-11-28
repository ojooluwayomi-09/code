import { Inject, Injectable } from '@nestjs/common';
import type { MediaKind } from '@r2t/contracts';
import { Clock } from '../../core/time/clock';
import { STORAGE_PORT, type StoragePort } from '../../integrations';
import { AssetUrls } from './infrastructure/asset-urls';
import { MediaAssetsRepository } from './infrastructure/media-assets.repository';
import { uploadInvalid } from './media.errors';

export interface ResolvedAsset {
  id: string;
  kind: MediaKind;
  mime: string;
  url: string;
}

/** How other modules use uploads: check ownership before attaching, resolve URLs, release replaced files. */
@Injectable()
export class MediaFacade {
  constructor(
    private readonly assets: MediaAssetsRepository,
    private readonly urls: AssetUrls,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    private readonly clock: Clock,
  ) {}

  /** Throws unless the asset is a completed upload of this kind, owned by this user. */
  async requireUsable(assetId: string, ownerUserId: string, kind: MediaKind): Promise<void> {
    const a = await this.assets.findById(assetId);
    if (!a || a.ownerUserId !== ownerUserId || a.status !== 'READY' || a.kind !== kind) {
      throw uploadInvalid("That file can't be used here. Please upload it again.");
    }
  }

  /** URLs for completed uploads, keyed by asset ID. Missing/deleted IDs are simply absent. */
  async resolve(ids: readonly (string | null | undefined)[]): Promise<Map<string, ResolvedAsset>> {
    const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
    const rows = await this.assets.findReadyByIds(unique);
    const pairs = await Promise.all(rows.map(async (a) => [a.id, { id: a.id, kind: a.kind, mime: a.mime, url: await this.urls.for(a) }] as const));
    return new Map(pairs);
  }

  /** The file is no longer used (replaced or removed): delete it from storage. */
  async release(assetId: string | null | undefined): Promise<void> {
    if (!assetId) return;
    const a = await this.assets.findById(assetId);
    if (!a || a.status === 'DELETED') return;
    await this.storage.delete(a.visibility === 'PUBLIC' ? 'public' : 'private', a.storageKey);
    await this.assets.markDeleted(a.id, this.clock.now());
  }
}
