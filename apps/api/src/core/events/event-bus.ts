import { Injectable } from '@nestjs/common';
import type { AnyDomainEvent, DomainEventName, EventOf } from '@r2t/contracts';
import { UnitOfWork } from '../database/unit-of-work';

export function createEvent<N extends DomainEventName>(
  name: N,
  payload: EventOf<N>['payload'],
  version: EventOf<N>['version'] = 1,
): EventOf<N> {
  return { name, version, occurredAt: new Date().toISOString(), payload } as EventOf<N>;
}

/**
 * Publishes domain events through the transactional outbox (ADR 0009).
 * `publish` only RECORDS the event, in the caller's transaction when inside `UnitOfWork.run`,
 * so an event exists if and only if the change that caused it was saved. `OutboxRelay` then
 * delivers it to `@OnEvent('<name>')` listeners, at least once: listeners must be idempotent.
 */
@Injectable()
export class EventBus {
  constructor(private readonly uow: UnitOfWork) {}

  async publish(event: AnyDomainEvent): Promise<void> {
    await this.uow.db.outboxEvent.create({ data: { name: event.name, event: event as object } });
  }
}
