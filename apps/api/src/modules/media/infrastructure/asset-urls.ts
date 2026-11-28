import { Inject, Injectable } from '@nestjs/common';
import { STORAGE_PORT, type StoragePort } from '../../../integrations';
import { MEDIA_CONFIG } from '../media.config';
import type { MediaAssetRecord } from '../media.types';

/** Public files get their stable URL; private files a short-lived link. */
@Injectable()
export class AssetUrls {
  constructor(@Inject(STORAGE_PORT) private readonly storage: StoragePort) {}

  for(asset: MediaAssetRecord): Promise<string> {
    return asset.visibility === 'PUBLIC'
      ? Promise.resolve(this.storage.publicUrl(asset.storageKey))
      : this.storage.createDownloadUrl(asset.storageKey, MEDIA_CONFIG.privateLinkTtlSeconds);
  }
}
