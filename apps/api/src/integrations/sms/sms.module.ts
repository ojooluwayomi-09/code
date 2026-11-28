import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../core/config/config.module';
import { ConsoleSmsAdapter } from './console.adapter';
import { DevSmsController } from './dev-sms.controller';
import { SMS_PORT, type SmsPort } from './sms.port';
import { TermiiSmsAdapter } from './termii.adapter';

/** Picks the SMS adapter from SMS_PROVIDER. Business code only ever injects SMS_PORT. */
@Global()
@Module({
  // Answers 404 unless SMS_PROVIDER=console (development).
  controllers: [DevSmsController],
  providers: [
    {
      provide: SMS_PORT,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): SmsPort => {
        if (config.SMS_PROVIDER === 'termii') {
          if (!config.TERMII_API_KEY) throw new Error('TERMII_API_KEY is required when SMS_PROVIDER=termii');
          return new TermiiSmsAdapter({ apiKey: config.TERMII_API_KEY, senderId: config.TERMII_SENDER_ID, baseUrl: config.TERMII_BASE_URL });
        }
        return new ConsoleSmsAdapter();
      },
    },
  ],
  exports: [SMS_PORT],
})
export class SmsModule {}
