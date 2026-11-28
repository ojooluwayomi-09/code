import { Module } from '@nestjs/common';
import { MediaModule } from '../media';
import { TeachersController } from './api/teachers.controller';
import { TeacherProfilesRepository } from './infrastructure/teacher-profiles.repository';
import { VerificationListener } from './listeners/verification.listener';
import { TeachersFacade } from './teachers.facade';
import { AddPortfolioItemUseCase, RemovePortfolioItemUseCase, SetProfileMediaUseCase } from './use-cases/files.use-cases';
import { GetMyProfileUseCase, GetPublicProfileUseCase, ProfileViews, SaveMyProfileUseCase } from './use-cases/profile.use-cases';

@Module({
  imports: [MediaModule],
  controllers: [TeachersController],
  providers: [
    TeacherProfilesRepository, ProfileViews,
    GetMyProfileUseCase, SaveMyProfileUseCase, GetPublicProfileUseCase,
    SetProfileMediaUseCase, AddPortfolioItemUseCase, RemovePortfolioItemUseCase,
    TeachersFacade,
    VerificationListener,
  ],
  exports: [TeachersFacade],
})
export class TeachersModule {}
