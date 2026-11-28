import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity';
import { SchoolsModule } from '../schools';
import { JobsController } from './api/jobs.controller';
import { JobsRepository } from './infrastructure/jobs.repository';
import { JobsFacade } from './jobs.facade';
import {
  ChangeJobStatusUseCase, CreateJobUseCase, GetJobUseCase, JobAccess, ListSchoolJobsUseCase, UpdateJobUseCase,
} from './use-cases/manage-jobs.use-cases';
import { GetPublicJobUseCase, GetSalaryBenchmarkUseCase, ListPublicJobsUseCase } from './use-cases/public-jobs.use-cases';

@Module({
  imports: [IdentityModule, SchoolsModule],
  controllers: [JobsController],
  providers: [
    JobsRepository, JobAccess,
    ListSchoolJobsUseCase, GetJobUseCase, CreateJobUseCase, UpdateJobUseCase, ChangeJobStatusUseCase,
    ListPublicJobsUseCase, GetPublicJobUseCase, GetSalaryBenchmarkUseCase,
    JobsFacade,
  ],
  exports: [JobsFacade],
})
export class JobsModule {}
