import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { EventBus } from './event-bus';
import { OutboxRelay } from './outbox-relay';

@Global()
@Module({ imports: [EventEmitterModule.forRoot()], providers: [EventBus, OutboxRelay], exports: [EventBus] })
export class EventsModule {}
