import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { mediaRoutes as routes, type CreateUploadRequest, type CreateUploadResponse, type MediaAsset } from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, type AuthUser } from '../../../core/security';
import { CompleteUploadUseCase, CreateUploadUseCase } from '../use-cases/upload.use-cases';

@Controller()
export class MediaController {
  constructor(private readonly createUpload: CreateUploadUseCase, private readonly completeUpload: CompleteUploadUseCase) {}

  @Post(routes.createUpload.path)
  @HttpCode(200)
  create(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.createUpload.body)) body: CreateUploadRequest): Promise<CreateUploadResponse> {
    return this.createUpload.execute(user.id, body);
  }

  @Post(routes.completeUpload.path)
  @HttpCode(200)
  complete(@CurrentUser() user: AuthUser, @Param('assetId', ParseUUIDPipe) assetId: string): Promise<MediaAsset> {
    return this.completeUpload.execute(user.id, assetId);
  }
}
