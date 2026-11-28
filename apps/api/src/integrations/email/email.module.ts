import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../core/config/config.module';
import { ConsoleEmailAdapter } from './console.adapter';
import { EMAIL_PORT, type EmailPort } from './email.port';
import { MailpitEmailAdapter } from './mailpit.adapter';
import { ResendEmailAdapter } from './resend.adapter';

/** Picks the email adapter from EMAIL_PROVIDER. */
@Global()
@Module({
  providers: [
    {
      provide: EMAIL_PORT,
      inject: [APP_CONFIG],
      useFactory: (c: AppConfig): EmailPort => {
        if (c.EMAIL_PROVIDER === 'resend') return new ResendEmailAdapter({ apiKey: c.RESEND_API_KEY!, from: c.EMAIL_FROM });
        if (c.EMAIL_PROVIDER === 'mailpit') return new MailpitEmailAdapter({ baseUrl: c.MAILPIT_URL, from: c.EMAIL_FROM });
        return new ConsoleEmailAdapter();
      },
    },
  ],
  exports: [EMAIL_PORT],
})
export class EmailModule {}
