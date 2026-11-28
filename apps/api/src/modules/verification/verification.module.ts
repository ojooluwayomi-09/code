import { Module } from '@nestjs/common';
import { MediaModule } from '../media';
import { SchoolsModule } from '../schools';
import { TeachersModule } from '../teachers';
import { VerificationController } from './api/verification.controller';
import { EvidenceCleanupJob } from './evidence-cleanup.job';
import { ChecksRepository } from './infrastructure/checks.repository';
import { DecideCheckUseCase, GetCheckForReviewUseCase, ReviewQueueUseCase, SchoolReviewUseCases } from './use-cases/review.use-cases';
import { MyVerificationUseCase, SubmitCheckUseCase } from './use-cases/teacher-checks.use-cases';

@Module({
  imports: [MediaModule, SchoolsModule, TeachersModule],
  controllers: [VerificationController],
  providers: [ChecksRepository, MyVerificationUseCase, SubmitCheckUseCase, ReviewQueueUseCase, GetCheckForReviewUseCase, DecideCheckUseCase, SchoolReviewUseCases, EvidenceCleanupJob],
})
export class VerificationModule {}
