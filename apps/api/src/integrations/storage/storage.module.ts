import { type DynamicModule, Global, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../core/config/config.module';
import { LocalStorageController } from './local-storage.controller';
import { LocalStorageAdapter } from './local.adapter';
import { R2StorageAdapter } from './r2.adapter';
import { STORAGE_PORT, type StoragePort } from './storage.port';

/** Picks the storage adapter from STORAGE_PROVIDER. Business code only ever injects STORAGE_PORT. */
@Global()
@Module({})
export class StorageModule {
  static forRoot(): DynamicModule {
    return {
      module: StorageModule,
      // Its routes answer 404 unless STORAGE_PROVIDER=local. (Config isn't read here: this runs at import time, before .env loads.)
      controllers: [LocalStorageController],
      providers: [
        {
          provide: STORAGE_PORT,
          inject: [APP_CONFIG],
          useFactory: (c: AppConfig): StoragePort =>
            c.STORAGE_PROVIDER === 'r2'
              ? new R2StorageAdapter({
                  accountId: c.R2_ACCOUNT_ID!, accessKeyId: c.R2_ACCESS_KEY_ID!, secretAccessKey: c.R2_SECRET_ACCESS_KEY!,
                  publicBucket: c.R2_PUBLIC_BUCKET, privateBucket: c.R2_PRIVATE_BUCKET, publicBaseUrl: c.R2_PUBLIC_BASE_URL!,
                })
              : new LocalStorageAdapter(c.STORAGE_LOCAL_DIR, c.STORAGE_SIGNING_SECRET!, c.STORAGE_LOCAL_UPLOAD_URL ?? `http://localhost:${c.PORT}`),
        },
      ],
      exports: [STORAGE_PORT],
    };
  }
}
