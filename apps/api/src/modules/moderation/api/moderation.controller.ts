import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  moderationRoutes as routes, ReportTargetTypeSchema, type CreateReport, type ModerationDecision, type ReportCase, type ReportQueue, type ReportTargetType,
} from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, Roles, type AuthUser } from '../../../core/security';
import { caseNotFound } from '../moderation.errors';
import { CreateReportUseCase } from '../use-cases/report.use-case';
import { DecideReportCaseUseCase, GetReportCaseUseCase, ReportQueueUseCase } from '../use-cases/review.use-cases';

const targetType = (raw: string): ReportTargetType => {
  const t = ReportTargetTypeSchema.safeParse(raw.toUpperCase());
  if (!t.success) throw caseNotFound();
  return t.data;
};

@Controller()
export class ModerationController {
  constructor(
    private readonly createReport: CreateReportUseCase,
    private readonly queueUseCase: ReportQueueUseCase,
    private readonly getCase: GetReportCaseUseCase,
    private readonly decideCase: DecideReportCaseUseCase,
  ) {}

  @Post(routes.report.path)
  @HttpCode(201)
  report(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.report.body)) body: CreateReport): Promise<{ received: true }> {
    return this.createReport.execute(user.id, body);
  }

  // ---- Review team (ADMIN) ----
  @Roles('ADMIN')
  @Get(routes.queue.path)
  queue(): Promise<ReportQueue> {
    return this.queueUseCase.execute();
  }

  @Roles('ADMIN')
  @Get(routes.getCase.path)
  case(@Param('targetType') type: string, @Param('targetId', ParseUUIDPipe) id: string): Promise<ReportCase> {
    return this.getCase.execute(targetType(type), id);
  }

  @Roles('ADMIN')
  @Post(routes.decide.path)
  @HttpCode(200)
  decide(
    @CurrentUser() user: AuthUser,
    @Param('targetType') type: string,
    @Param('targetId', ParseUUIDPipe) id: string,
    @Body(new ZodBody(routes.decide.body)) body: ModerationDecision,
  ): Promise<ReportCase> {
    return this.decideCase.execute(user.id, targetType(type), id, body);
  }
}
