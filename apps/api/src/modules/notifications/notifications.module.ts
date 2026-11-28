import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity';
import { JobsModule } from '../jobs';
import { MatchingModule } from '../matching';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { NotificationsController } from './api/notifications.controller';
import { NotificationsRepository } from './infrastructure/notifications.repository';
import { AlertListeners } from './listeners/alert.listeners';
import { NotificationDispatcher } from './notification.dispatcher';
import { NotifyService } from './notify.service';

@Module({
  imports: [IdentityModule, JobsModule, MatchingModule, SchoolsModule, TeachersModule],
  controllers: [NotificationsController],
  providers: [NotificationsRepository, NotifyService, NotificationDispatcher, AlertListeners],
})
export class NotificationsModule {}
