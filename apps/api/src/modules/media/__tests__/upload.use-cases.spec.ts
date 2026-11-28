import { beforeEach, describe, expect, it } from 'vitest';
import { CreateUploadRequestSchema, ErrorCode, type CreateUploadRequest } from '@r2t/contracts';
import { AppError } from '../../../core/http/app-error';
import { AssetUrls } from '../infrastructure/asset-urls';
import { MediaFacade } from '../media.facade';
import type { MediaAssetRecord } from '../media.types';
import { CompleteUploadUseCase, CreateUploadUseCase } from '../use-cases/upload.use-cases';

class FakeAssets {
  rows = new Map<string, MediaAssetRecord>();
  private n = 0;
  async create(d: Omit<MediaAssetRecord, 'id' | 'status'>) {
    const r: MediaAssetRecord = { id: `asset-${++this.n}`, status: 'PENDING', ...d };
    this.rows.set(r.id, r);
    return r;
  }
  async findById(id: string) { return this.rows.get(id) ?? null; }
  async findReadyByIds(ids: string[]) { return ids.map((id) => this.rows.get(id)).filter((r): r is MediaAssetRecord => r?.status === 'READY'); }
  async markReady(id: string, sizeBytes: number) { const r = { ...this.rows.get(id)!, status: 'READY' as const, sizeBytes }; this.rows.set(id, r); return r; }
  async markDeleted(id: string) { this.rows.get(id)!.status = 'DELETED'; }
}

class FakeStorage {
  files = new Map<string, number>(); // "bucket/key" -> size
  async createUploadTarget(bucket: string, key: string, mime: string, ttl: number) {
    return { url: `https://upload/${bucket}/${key}`, headers: { 'content-type': mime }, expiresInSeconds: ttl };
  }
  async head(bucket: string, key: string) { const s = this.files.get(`${bucket}/${key}`); return s === undefined ? null : { sizeBytes: s }; }
  publicUrl(key: string) { return `https://public/${key}`; }
  async createDownloadUrl(key: string) { return `https://private/${key}?sig=x`; }
  async delete(bucket: string, key: string) { this.files.delete(`${bucket}/${key}`); }
}

const clock = { now: () => new Date('2026-11-17T10:00:00Z') };
const req = (r: CreateUploadRequest) => CreateUploadRequestSchema.parse(r);
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as AppError).code;

describe('uploads', () => {
  let assets: FakeAssets, storage: FakeStorage, create: CreateUploadUseCase, complete: CompleteUploadUseCase, facade: MediaFacade;

  beforeEach(() => {
    assets = new FakeAssets();
    storage = new FakeStorage();
    const urls = new AssetUrls(storage as never);
    create = new CreateUploadUseCase(assets as never, storage as never);
    complete = new CompleteUploadUseCase(assets as never, storage as never, urls, clock as never);
    facade = new MediaFacade(assets as never, urls, storage as never, clock as never);
  });

  const upload = async (owner: string, r: CreateUploadRequest, actualBytes = r.sizeBytes) => {
    const t = await create.execute(owner, req(r));
    const a = assets.rows.get(t.assetId)!;
    storage.files.set(`${a.visibility === 'PUBLIC' ? 'public' : 'private'}/${a.storageKey}`, actualBytes);
    return t.assetId;
  };

  it('rejects wrong file types and oversized files before any upload link is issued', () => {
    expect(() => req({ kind: 'PROFILE_PHOTO', mime: 'application/pdf', sizeBytes: 100 })).toThrow();
    expect(() => req({ kind: 'PROFILE_PHOTO', mime: 'image/jpeg', sizeBytes: 50 * 1024 * 1024 })).toThrow();
  });

  it('photo: public bucket, stable URL once complete', async () => {
    const id = await upload('u1', { kind: 'PROFILE_PHOTO', mime: 'image/jpeg', sizeBytes: 1000 });
    expect(assets.rows.get(id)!.storageKey).toMatch(/^profile_photo-[0-9a-f-]+\.jpg$/);
    const done = await complete.execute('u1', id);
    expect(done.url).toMatch(/^https:\/\/public\/profile_photo-/);
    await facade.requireUsable(id, 'u1', 'PROFILE_PHOTO');
  });

  it('portfolio files are private and get signed links', async () => {
    const id = await upload('u1', { kind: 'PORTFOLIO_FILE', mime: 'application/pdf', sizeBytes: 1000 });
    expect((await complete.execute('u1', id)).url).toMatch(/^https:\/\/private\/.*\?sig=/);
  });

  it("can't complete someone else's upload or one that never arrived", async () => {
    const id = await upload('u1', { kind: 'PROFILE_PHOTO', mime: 'image/png', sizeBytes: 1000 });
    expect(await codeOf(complete.execute('u2', id))).toBe(ErrorCode.UPLOAD_NOT_FOUND);
    const t = await create.execute('u1', req({ kind: 'PROFILE_PHOTO', mime: 'image/png', sizeBytes: 1000 }));
    expect(await codeOf(complete.execute('u1', t.assetId))).toBe(ErrorCode.UPLOAD_NOT_FOUND);
  });

  it('deletes a file that turned out bigger than allowed', async () => {
    const id = await upload('u1', { kind: 'PROFILE_PHOTO', mime: 'image/png', sizeBytes: 1000 }, 6 * 1024 * 1024);
    expect(await codeOf(complete.execute('u1', id))).toBe(ErrorCode.UPLOAD_INVALID);
    expect(storage.files.size).toBe(0);
    expect(assets.rows.get(id)!.status).toBe('DELETED');
  });

  it('only lets the owner attach a completed upload of the right kind', async () => {
    const id = await upload('u1', { kind: 'PROFILE_PHOTO', mime: 'image/png', sizeBytes: 1000 });
    expect(await codeOf(facade.requireUsable(id, 'u1', 'PROFILE_PHOTO'))).toBe(ErrorCode.UPLOAD_INVALID); // not completed yet
    await complete.execute('u1', id);
    expect(await codeOf(facade.requireUsable(id, 'u2', 'PROFILE_PHOTO'))).toBe(ErrorCode.UPLOAD_INVALID);
    expect(await codeOf(facade.requireUsable(id, 'u1', 'INTRO_VIDEO'))).toBe(ErrorCode.UPLOAD_INVALID);
  });

  it('release deletes the file; resolve skips it afterwards', async () => {
    const id = await upload('u1', { kind: 'PROFILE_PHOTO', mime: 'image/png', sizeBytes: 1000 });
    await complete.execute('u1', id);
    expect((await facade.resolve([id, null])).get(id)?.url).toBeDefined();
    await facade.release(id);
    expect(storage.files.size).toBe(0);
    expect((await facade.resolve([id])).size).toBe(0);
  });
});
