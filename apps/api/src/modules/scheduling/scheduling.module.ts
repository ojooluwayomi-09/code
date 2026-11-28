import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications';
import { JobsModule } from '../jobs';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { SchedulingController } from './api/scheduling.controller';
import { InterviewsRepository } from './infrastructure/interviews.repository';
import { InterviewReminderJob } from './reminder.job';
import {
  BookInterviewUseCase, CancelInterviewUseCase, GetInterviewUseCase, InterviewAccess, InterviewCalendarUseCase, ProposeInterviewUseCase, UpcomingInterviewsUseCase,
} from './use-cases/interview.use-cases';

@Module({
  imports: [ApplicationsModule, JobsModule, SchoolsModule, TeachersModule],
  controllers: [SchedulingController],
  providers: [
    InterviewsRepository, InterviewAccess,
    GetInterviewUseCase, ProposeInterviewUseCase, BookInterviewUseCase, CancelInterviewUseCase, UpcomingInterviewsUseCase, InterviewCalendarUseCase,
    InterviewReminderJob,
  ],
})
export class SchedulingModule {}
