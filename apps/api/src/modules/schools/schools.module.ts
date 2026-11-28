import { Module } from '@nestjs/common';
import { MediaModule } from '../media';
import { SchoolsController } from './api/schools.controller';
import { SchoolsRepository } from './infrastructure/schools.repository';
import { SchoolsFacade } from './schools.facade';
import {
  CreateSchoolUseCase, ListMySchoolsUseCase, RequestSchoolVerificationUseCase, UpdateSchoolUseCase,
} from './use-cases/school.use-cases';

@Module({
  imports: [MediaModule],
  controllers: [SchoolsController],
  providers: [SchoolsRepository, ListMySchoolsUseCase, CreateSchoolUseCase, UpdateSchoolUseCase, RequestSchoolVerificationUseCase, SchoolsFacade],
  exports: [SchoolsFacade],
})
export class SchoolsModule {}
