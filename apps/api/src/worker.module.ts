import { Module } from '@nestjs/common';
import { CoreModule } from './core/core.module';

/**
 * Background worker (ROLE=worker). Queue consumers (BullMQ) are registered here
 * from Phase 3 onward, e.g. notification sending and verification jobs.
 */
@Module({ imports: [CoreModule] })
export class WorkerModule {}
