import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { matchingRoutes as routes, type JobsForMe, type SuggestedTeacher } from '@r2t/contracts';
import { CurrentUser, Roles, type AuthUser } from '../../../core/security';
import { JobsForTeacherUseCase, SuggestTeachersUseCase } from '../use-cases/match.use-cases';

@Controller()
export class MatchingController {
  constructor(private readonly jobsForTeacher: JobsForTeacherUseCase, private readonly suggestTeachers: SuggestTeachersUseCase) {}

  @Roles('TEACHER')
  @Get(routes.jobsForMe.path)
  jobsForMe(@CurrentUser() user: AuthUser): Promise<JobsForMe> {
    return this.jobsForTeacher.execute(user.id);
  }

  @Roles('SCHOOL_MEMBER')
  @Get(routes.suggestedTeachers.path)
  async suggested(@CurrentUser() user: AuthUser, @Param('jobId', ParseUUIDPipe) jobId: string): Promise<{ items: SuggestedTeacher[] }> {
    return { items: await this.suggestTeachers.execute(user.id, jobId) };
  }
}
