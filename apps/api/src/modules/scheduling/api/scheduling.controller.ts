import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { interviewRoutes as routes, type Interview, type ProposeInterview, type UpcomingInterview } from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, type AuthUser } from '../../../core/security';
import {
  BookInterviewUseCase, CancelInterviewUseCase, GetInterviewUseCase, InterviewCalendarUseCase, ProposeInterviewUseCase, UpcomingInterviewsUseCase,
} from '../use-cases/interview.use-cases';

/** Who may do what is decided per application (its teacher, or its school team) in the use cases. */
@Controller()
export class SchedulingController {
  constructor(
    private readonly getOne: GetInterviewUseCase,
    private readonly proposeUseCase: ProposeInterviewUseCase,
    private readonly bookUseCase: BookInterviewUseCase,
    private readonly cancelUseCase: CancelInterviewUseCase,
    private readonly upcomingUseCase: UpcomingInterviewsUseCase,
    private readonly calendar: InterviewCalendarUseCase,
  ) {}

  @Get(routes.upcoming.path)
  async upcoming(@CurrentUser() user: AuthUser): Promise<{ items: UpcomingInterview[] }> {
    return { items: await this.upcomingUseCase.execute(user.id) };
  }

  @Get(routes.forApplication.path)
  forApplication(@CurrentUser() user: AuthUser, @Param('applicationId', ParseUUIDPipe) id: string) {
    return this.getOne.execute(user.id, id);
  }

  @Post(routes.propose.path)
  @HttpCode(200)
  propose(@CurrentUser() user: AuthUser, @Param('applicationId', ParseUUIDPipe) id: string, @Body(new ZodBody(routes.propose.body)) body: ProposeInterview): Promise<Interview> {
    return this.proposeUseCase.execute(user.id, id, body);
  }

  @Post(routes.book.path)
  @HttpCode(200)
  book(@CurrentUser() user: AuthUser, @Param('interviewId', ParseUUIDPipe) id: string, @Body(new ZodBody(routes.book.body)) body: { slotId: string }): Promise<Interview> {
    return this.bookUseCase.execute(user.id, id, body.slotId);
  }

  @Post(routes.cancel.path)
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('interviewId', ParseUUIDPipe) id: string, @Body(new ZodBody(routes.cancel.body)) body: { reason?: string }): Promise<Interview> {
    return this.cancelUseCase.execute(user.id, id, body.reason);
  }

  @Get('interviews/:interviewId/calendar.ics')
  @Header('content-type', 'text/calendar; charset=utf-8')
  @Header('content-disposition', 'attachment; filename="interview.ics"')
  ics(@CurrentUser() user: AuthUser, @Param('interviewId', ParseUUIDPipe) id: string): Promise<string> {
    return this.calendar.execute(user.id, id);
  }
}
