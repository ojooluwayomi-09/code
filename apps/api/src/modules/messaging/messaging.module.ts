import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications';
import { JobsModule } from '../jobs';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { MessagingController } from './api/messaging.controller';
import { ConversationsRepository } from './infrastructure/conversations.repository';
import { MessagingFacade } from './messaging.facade';
import { UnreadReminderJob } from './reminder.job';
import { ConversationAccess } from './use-cases/access';
import {
  ConversationLabels, GetConversationUseCase, InboxUseCase, OpenConversationUseCase, PollMessagesUseCase, SendMessageUseCase,
} from './use-cases/conversation.use-cases';

@Module({
  imports: [ApplicationsModule, JobsModule, SchoolsModule, TeachersModule],
  controllers: [MessagingController],
  providers: [
    ConversationsRepository, ConversationAccess, ConversationLabels,
    OpenConversationUseCase, GetConversationUseCase, PollMessagesUseCase, SendMessageUseCase, InboxUseCase,
    UnreadReminderJob, MessagingFacade,
  ],
  exports: [MessagingFacade],
})
export class MessagingModule {}
