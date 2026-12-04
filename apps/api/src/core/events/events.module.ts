import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { EventBus } from './event-bus';
import { OutboxCleanupJob } from './outbox-cleanup.job';
import { OutboxRelay } from './outbox-relay';

@Global()
@Module({ imports: [EventEmitterModule.forRoot()], providers: [EventBus, OutboxRelay, OutboxCleanupJob], exports: [EventBus] })
export class EventsModule {}
