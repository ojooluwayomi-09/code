import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity';
import { JobsModule } from '../jobs';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { ApplicationsController } from './api/applications.controller';
import { ApplicationsFacade } from './applications.facade';
import { ApplicationsRepository } from './infrastructure/applications.repository';
import { JobClosedListener } from './listeners/job-closed.listener';
import { ApplicationAccess } from './use-cases/access';
import { AddNoteUseCase, CountApplicationsUseCase, GetCandidateUseCase, ListCandidatesUseCase } from './use-cases/school.use-cases';
import { ApplyUseCase, ListMyApplicationsUseCase } from './use-cases/teacher.use-cases';
import { TransitionApplicationUseCase } from './use-cases/transition.use-case';

@Module({
  imports: [IdentityModule, JobsModule, SchoolsModule, TeachersModule],
  controllers: [ApplicationsController],
  providers: [
    ApplicationsRepository, ApplicationAccess,
    ApplyUseCase, ListMyApplicationsUseCase,
    ListCandidatesUseCase, CountApplicationsUseCase, GetCandidateUseCase, AddNoteUseCase,
    TransitionApplicationUseCase,
    JobClosedListener,
    ApplicationsFacade,
  ],
  exports: [ApplicationsFacade],
})
export class ApplicationsModule {}
