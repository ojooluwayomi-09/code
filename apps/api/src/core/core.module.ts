import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { EventsModule } from './events/events.module';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module';
import { HealthModule } from './health/health.module';
import { LoggingModule } from './logging/logging.module';
import { ClockModule } from './time/clock';

/** Cross-cutting plumbing shared by all modules. No business logic lives in core. */
@Module({
  imports: [ConfigModule, ClockModule, LoggingModule, DatabaseModule, EventsModule, FeatureFlagsModule, HealthModule],
})
export class CoreModule {}
