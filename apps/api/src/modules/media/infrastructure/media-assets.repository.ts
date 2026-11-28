import { Injectable } from '@nestjs/common';
import type { MediaKind } from '@r2t/contracts';
import { PrismaService } from '../../../core/database/prisma.service';
import type { MediaAssetRecord } from '../media.types';

const select = { id: true, ownerUserId: true, kind: true, visibility: true, storageKey: true, mime: true, sizeBytes: true, status: true } as const;

@Injectable()
export class MediaAssetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(d: { ownerUserId: string; kind: MediaKind; visibility: 'PUBLIC' | 'PRIVATE'; storageKey: string; mime: string; sizeBytes: number }): Promise<MediaAssetRecord> {
    return this.prisma.mediaAsset.create({ data: d, select });
  }

  findById(id: string): Promise<MediaAssetRecord | null> {
    return this.prisma.mediaAsset.findUnique({ where: { id }, select });
  }

  findReadyByIds(ids: string[]): Promise<MediaAssetRecord[]> {
    return ids.length ? this.prisma.mediaAsset.findMany({ where: { id: { in: ids }, status: 'READY' }, select }) : Promise.resolve([]);
  }

  markReady(id: string, sizeBytes: number, at: Date): Promise<MediaAssetRecord> {
    return this.prisma.mediaAsset.update({ where: { id }, data: { status: 'READY', sizeBytes, readyAt: at }, select });
  }

  async markDeleted(id: string, at: Date): Promise<void> {
    await this.prisma.mediaAsset.update({ where: { id }, data: { status: 'DELETED', deletedAt: at } });
  }
}
