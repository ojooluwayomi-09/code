import { Module } from '@nestjs/common';
import { CoreModule } from './core/core.module';
import { SecurityModule } from './core/security';
import { EmailModule, GoogleModule, SmsModule, StorageModule } from './integrations';
import { AnalyticsModule } from './modules/analytics';
import { ApplicationsModule } from './modules/applications';
import { IdentityModule } from './modules/identity';
import { JobsModule } from './modules/jobs';
import { MatchingModule } from './modules/matching';
import { MessagingModule } from './modules/messaging';
import { ModerationModule } from './modules/moderation';
import { SchedulingModule } from './modules/scheduling';
import { NotificationsModule } from './modules/notifications';
import { MediaModule } from './modules/media';
import { SchoolsModule } from './modules/schools';
import { TeachersModule } from './modules/teachers';
import { VerificationModule } from './modules/verification';

/**
 * The ONLY file that knows every module. To add a feature module:
 *   1. create src/modules/<name>/ following modules/identity
 *   2. import it here via its index.ts
 */
@Module({
  imports: [
    CoreModule,
    SmsModule,
    EmailModule,
    GoogleModule,
    StorageModule.forRoot(),
    SecurityModule.forRoot({ sessionProvider: IdentityModule }),
    IdentityModule,
    MediaModule,
    TeachersModule,
    SchoolsModule,
    JobsModule,
    ApplicationsModule,
    MatchingModule,
    AnalyticsModule,
    VerificationModule,
    NotificationsModule,
    MessagingModule,
    SchedulingModule,
    ModerationModule,
  ],
})
export class AppModule {}
