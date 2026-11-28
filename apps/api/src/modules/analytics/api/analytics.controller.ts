import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { analyticsRoutes as routes, type JobViewStats, type RecordView, type TeacherViewStats } from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, OptionalUser, Public, Roles, type AuthUser } from '../../../core/security';
import { MyProfileViewsUseCase, RecordViewUseCase, SchoolJobViewsUseCase } from '../use-cases/views.use-cases';

@Controller()
export class AnalyticsController {
  constructor(private readonly record: RecordViewUseCase, private readonly myViews: MyProfileViewsUseCase, private readonly jobViews: SchoolJobViewsUseCase) {}

  /** Public (signed-out visitors count too); if a session cookie is present the viewer is identified. */
  @Public()
  @Post(routes.recordView.path)
  @HttpCode(200)
  async view(@OptionalUser() user: AuthUser | undefined, @Body(new ZodBody(routes.recordView.body)) body: RecordView): Promise<{ ok: true }> {
    await this.record.execute(user?.id ?? null, body);
    return { ok: true };
  }

  @Roles('TEACHER')
  @Get(routes.myProfileViews.path)
  mine(@CurrentUser() user: AuthUser): Promise<TeacherViewStats> {
    return this.myViews.execute(user.id);
  }

  @Roles('SCHOOL_MEMBER')
  @Get(routes.schoolJobViews.path)
  jobs(@CurrentUser() user: AuthUser, @Param('schoolId', ParseUUIDPipe) schoolId: string): Promise<JobViewStats> {
    return this.jobViews.execute(user.id, schoolId);
  }
}
