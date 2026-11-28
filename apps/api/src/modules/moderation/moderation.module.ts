import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity';
import { JobsModule } from '../jobs';
import { MessagingModule } from '../messaging';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { ModerationController } from './api/moderation.controller';
import { ReportsRepository } from './infrastructure/reports.repository';
import { CreateReportUseCase } from './use-cases/report.use-case';
import { DecideReportCaseUseCase, GetReportCaseUseCase, ReportQueueUseCase } from './use-cases/review.use-cases';
import { ReportTargets } from './use-cases/targets';

@Module({
  imports: [IdentityModule, TeachersModule, JobsModule, SchoolsModule, MessagingModule],
  controllers: [ModerationController],
  providers: [ReportsRepository, ReportTargets, CreateReportUseCase, ReportQueueUseCase, GetReportCaseUseCase, DecideReportCaseUseCase],
})
export class ModerationModule {}
