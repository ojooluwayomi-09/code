import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications';
import { JobsModule } from '../jobs';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { MatchingController } from './api/matching.controller';
import { MatchingFacade } from './matching.facade';
import { JobsForTeacherUseCase, SuggestTeachersUseCase } from './use-cases/match.use-cases';

/** Owns no tables: it reads through other modules' facades and scores with packages/domain/matching. */
@Module({
  imports: [ApplicationsModule, JobsModule, SchoolsModule, TeachersModule],
  controllers: [MatchingController],
  providers: [JobsForTeacherUseCase, SuggestTeachersUseCase, MatchingFacade],
  exports: [MatchingFacade],
})
export class MatchingModule {}
