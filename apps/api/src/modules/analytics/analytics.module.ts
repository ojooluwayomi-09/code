import { Module } from '@nestjs/common';
import { JobsModule } from '../jobs';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { AnalyticsController } from './api/analytics.controller';
import { PageViewsRepository } from './infrastructure/page-views.repository';
import { PageViewsCleanupJob } from './page-views-cleanup.job';
import { MyProfileViewsUseCase, RecordViewUseCase, SchoolJobViewsUseCase } from './use-cases/views.use-cases';

@Module({
  imports: [JobsModule, SchoolsModule, TeachersModule],
  controllers: [AnalyticsController],
  providers: [PageViewsRepository, PageViewsCleanupJob, RecordViewUseCase, MyProfileViewsUseCase, SchoolJobViewsUseCase],
})
export class AnalyticsModule {}
