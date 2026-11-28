// PUBLIC API of the messaging module. Others learn about unread messages from its events;
// moderation looks up reported messages through the facade.
export { MessagingModule } from './messaging.module';
export { MessagingFacade, type ReportableMessage } from './messaging.facade';
