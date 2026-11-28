import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../core/config/config.module';
import { GOOGLE_OAUTH, GoogleOAuthClient, type GoogleOAuthPort } from './google-oauth';

/** Provides GOOGLE_OAUTH, or null when GOOGLE_CLIENT_ID/SECRET aren't set (the Google button is then hidden). */
@Global()
@Module({
  providers: [{
    provide: GOOGLE_OAUTH,
    inject: [APP_CONFIG],
    useFactory: (c: AppConfig): GoogleOAuthPort | null =>
      c.GOOGLE_CLIENT_ID && c.GOOGLE_CLIENT_SECRET ? new GoogleOAuthClient({ clientId: c.GOOGLE_CLIENT_ID, clientSecret: c.GOOGLE_CLIENT_SECRET }) : null,
  }],
  exports: [GOOGLE_OAUTH],
})
export class GoogleModule {}
