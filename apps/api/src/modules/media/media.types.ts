import type { MediaKind } from '@r2t/contracts';

export interface MediaAssetRecord {
  id: string;
  ownerUserId: string;
  kind: MediaKind;
  visibility: 'PUBLIC' | 'PRIVATE';
  storageKey: string;
  mime: string;
  sizeBytes: number;
  status: 'PENDING' | 'READY' | 'DELETED';
}
