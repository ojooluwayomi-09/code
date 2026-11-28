import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import type { TransactionClient } from './generated/internal/prismaNamespace';
import { PrismaService } from './prisma.service';

export type Db = TransactionClient;

/**
 * Lets a use case make several writes, from several repositories, plus its domain events,
 * succeed or fail together, without repositories passing transaction objects around.
 *
 *   await this.uow.run(async () => {
 *     await this.applications.setStatus(...);   // repository uses `this.uow.db`
 *     await this.events.publish(event);         // outbox row joins the same transaction
 *   });
 *
 * Outside `run`, `db` is the normal client, so the same repository code works either way.
 */
@Injectable()
export class UnitOfWork {
  private readonly current = new AsyncLocalStorage<Db>();

  constructor(private readonly prisma: PrismaService) {}

  get db(): Db {
    return this.current.getStore() ?? this.prisma;
  }

  /** Runs `fn` in one transaction. Nested calls join the outer transaction. */
  run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.current.getStore()) return fn();
    return this.prisma.$transaction((tx) => this.current.run(tx, fn));
  }
}
