import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { verificationRoutes as routes, type CheckReview, type Decision, type MyVerification, type ReviewQueue, type SchoolReview, type SubmitCheck } from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, Roles, type AuthUser } from '../../../core/security';
import { DecideCheckUseCase, GetCheckForReviewUseCase, ReviewQueueUseCase, SchoolReviewUseCases } from '../use-cases/review.use-cases';
import { MyVerificationUseCase, SubmitCheckUseCase } from '../use-cases/teacher-checks.use-cases';

@Controller()
export class VerificationController {
  constructor(
    private readonly mine: MyVerificationUseCase,
    private readonly submitCheck: SubmitCheckUseCase,
    private readonly reviewQueue: ReviewQueueUseCase,
    private readonly getCheck: GetCheckForReviewUseCase,
    private readonly decideCheck: DecideCheckUseCase,
    private readonly schoolReview: SchoolReviewUseCases,
  ) {}

  // ---- Teacher ----
  @Roles('TEACHER')
  @Get(routes.mine.path)
  myVerification(@CurrentUser() user: AuthUser): Promise<MyVerification> {
    return this.mine.execute(user.id);
  }

  @Roles('TEACHER')
  @Post(routes.submit.path)
  @HttpCode(200)
  submit(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.submit.body)) body: SubmitCheck): Promise<MyVerification> {
    return this.submitCheck.execute(user.id, body);
  }

  // ---- Review team (ADMIN) ----
  @Roles('ADMIN')
  @Get(routes.queue.path)
  queue(): Promise<ReviewQueue> {
    return this.reviewQueue.execute();
  }

  @Roles('ADMIN')
  @Get(routes.check.path)
  check(@CurrentUser() user: AuthUser, @Param('checkId', ParseUUIDPipe) id: string): Promise<CheckReview> {
    return this.getCheck.execute(user.id, id);
  }

  @Roles('ADMIN')
  @Post(routes.decideCheck.path)
  @HttpCode(200)
  async decide(@CurrentUser() user: AuthUser, @Param('checkId', ParseUUIDPipe) id: string, @Body(new ZodBody(routes.decideCheck.body)) body: Decision): Promise<{ ok: true }> {
    await this.decideCheck.execute(user.id, id, body);
    return { ok: true };
  }

  @Roles('ADMIN')
  @Get(routes.school.path)
  school(@Param('schoolId', ParseUUIDPipe) id: string): Promise<SchoolReview> {
    return this.schoolReview.view(id);
  }

  @Roles('ADMIN')
  @Post(routes.decideSchool.path)
  @HttpCode(200)
  async decideSchool(@CurrentUser() user: AuthUser, @Param('schoolId', ParseUUIDPipe) id: string, @Body(new ZodBody(routes.decideSchool.body)) body: Decision): Promise<{ ok: true }> {
    await this.schoolReview.decide(user.id, id, body);
    return { ok: true };
  }
}
