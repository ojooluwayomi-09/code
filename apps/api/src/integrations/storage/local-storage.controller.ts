import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { Controller, Get, HttpCode, Inject, Param, Put, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';
import { Public, SkipCsrf } from '../../core/security/decorators';
import { LocalStorageAdapter, SAFE_KEY } from './local.adapter';
import { STORAGE_PORT, type StoragePort } from './storage.port';

const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
};
const notFound = () => new AppError(ErrorCode.NOT_FOUND, 404, 'Not found');
const invalid = () => new AppError(ErrorCode.UPLOAD_INVALID, 403, 'This link is invalid or has expired');

/**
 * Development only: stands in for R2's upload/download endpoints. Always registered, but every
 * route answers 404 unless STORAGE_PROVIDER=local (so production has no local file endpoints).
 */
@Public()
@Controller('media/local')
export class LocalStorageController {
  constructor(@Inject(STORAGE_PORT) private readonly port: StoragePort) {}

  private get storage(): LocalStorageAdapter {
    if (!(this.port instanceof LocalStorageAdapter)) throw notFound();
    return this.port;
  }

  /** Signed token authorises the write (like an R2 presigned URL), so no session or CSRF header is needed. */
  @SkipCsrf()
  @Put('upload/:token')
  @HttpCode(200)
  async upload(@Param('token') token: string, @Req() req: Request): Promise<{ ok: true }> {
    const t = this.storage.verifyToken(token);
    if (!t || t.op !== 'put') throw invalid();
    if (req.headers['content-type'] !== t.mime) throw new AppError(ErrorCode.UPLOAD_INVALID, 400, 'Content-Type does not match the upload request');
    const body = req.body as unknown;
    if (!Buffer.isBuffer(body) || body.length === 0) throw new AppError(ErrorCode.UPLOAD_INVALID, 400, 'Empty upload');
    await this.storage.ensureDirs();
    await writeFile(this.storage.pathFor(t.bucket, t.key), body);
    return { ok: true };
  }

  @Get('public/:key')
  servePublic(@Param('key') key: string, @Res() res: Response): void {
    if (!SAFE_KEY.test(key)) throw invalid();
    void this.storage; // 404 unless local storage is active
    this.stream(res, 'public', key, 'public, max-age=31536000, immutable');
  }

  @Get('file/:token')
  servePrivate(@Param('token') token: string, @Res() res: Response): void {
    const t = this.storage.verifyToken(token);
    if (!t || t.op !== 'get') throw invalid();
    this.stream(res, 'private', t.key, 'private, no-store');
  }

  private stream(res: Response, bucket: 'public' | 'private', key: string, cache: string): void {
    const stream = createReadStream(this.storage.pathFor(bucket, key));
    stream.on('error', () => { if (!res.headersSent) res.status(404).json({ status: 404, code: ErrorCode.NOT_FOUND, title: 'Not found', type: 'about:blank' }); });
    stream.once('open', () => {
      res.setHeader('content-type', TYPES[extname(key)] ?? 'application/octet-stream');
      res.setHeader('cache-control', cache);
      res.setHeader('x-content-type-options', 'nosniff');
      stream.pipe(res);
    });
  }
}
