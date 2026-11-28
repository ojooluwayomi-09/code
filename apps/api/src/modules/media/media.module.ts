import { Module } from '@nestjs/common';
import { MediaController } from './api/media.controller';
import { AssetUrls } from './infrastructure/asset-urls';
import { MediaAssetsRepository } from './infrastructure/media-assets.repository';
import { MediaFacade } from './media.facade';
import { CompleteUploadUseCase, CreateUploadUseCase } from './use-cases/upload.use-cases';

@Module({
  controllers: [MediaController],
  providers: [MediaAssetsRepository, AssetUrls, CreateUploadUseCase, CompleteUploadUseCase, MediaFacade],
  exports: [MediaFacade],
})
export class MediaModule {}
