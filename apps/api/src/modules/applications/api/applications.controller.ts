import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  applicationRoutes as routes, type AddApplicationNote, type ApplicationCounts, type ApplicationNote, type ApplicationStatus, type ApplyToJob,
  type CandidateDetail, type CandidateSummary, type TeacherApplication, type TransitionApplication,
} from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, Roles, type AuthUser } from '../../../core/security';
import {
  AddNoteUseCase, CountApplicationsUseCase, GetCandidateUseCase, ListCandidatesUseCase,
} from '../use-cases/school.use-cases';
import { ApplyUseCase, ListMyApplicationsUseCase } from '../use-cases/teacher.use-cases';
import { TransitionApplicationUseCase } from '../use-cases/transition.use-case';

/** Route ORDER matters: `/applications/mine` must stay above `/applications/:applicationId`. */
@Controller()
export class ApplicationsController {
  constructor(
    private readonly apply: ApplyUseCase,
    private readonly listMine: ListMyApplicationsUseCase,
    private readonly listCandidates: ListCandidatesUseCase,
    private readonly countApplications: CountApplicationsUseCase,
    private readonly getCandidate: GetCandidateUseCase,
    private readonly addNote: AddNoteUseCase,
    private readonly transitionApp: TransitionApplicationUseCase,
  ) {}

  // ---- Teacher ----
  @Roles('TEACHER')
  @Post(routes.apply.path)
  create(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.apply.body)) body: ApplyToJob): Promise<TeacherApplication> {
    return this.apply.execute(user.id, body);
  }

  @Roles('TEACHER')
  @Get(routes.mine.path)
  async mine(@CurrentUser() user: AuthUser): Promise<{ items: TeacherApplication[] }> {
    return { items: await this.listMine.execute(user.id) };
  }

  // ---- School team ----
  @Roles('SCHOOL_MEMBER')
  @Get(routes.forJob.path)
  async forJob(@CurrentUser() user: AuthUser, @Param('jobId', ParseUUIDPipe) jobId: string): Promise<{ items: CandidateSummary[] }> {
    return { items: await this.listCandidates.execute(user.id, jobId) };
  }

  @Roles('SCHOOL_MEMBER')
  @Get(routes.countsForSchool.path)
  counts(@CurrentUser() user: AuthUser, @Param('schoolId', ParseUUIDPipe) schoolId: string): Promise<ApplicationCounts> {
    return this.countApplications.execute(user.id, schoolId);
  }

  @Roles('SCHOOL_MEMBER')
  @Get(routes.detail.path)
  detail(@CurrentUser() user: AuthUser, @Param('applicationId', ParseUUIDPipe) id: string): Promise<CandidateDetail> {
    return this.getCandidate.execute(user.id, id);
  }

  @Roles('SCHOOL_MEMBER')
  @Post(routes.addNote.path)
  async note(
    @CurrentUser() user: AuthUser,
    @Param('applicationId', ParseUUIDPipe) id: string,
    @Body(new ZodBody(routes.addNote.body)) body: AddApplicationNote,
  ): Promise<{ notes: ApplicationNote[] }> {
    return { notes: await this.addNote.execute(user.id, id, body.body) };
  }

  // ---- Either side (role checked per application in the use case) ----
  @Post(routes.transition.path)
  transition(
    @CurrentUser() user: AuthUser,
    @Param('applicationId', ParseUUIDPipe) id: string,
    @Body(new ZodBody(routes.transition.body)) body: TransitionApplication,
  ): Promise<{ id: string; status: ApplicationStatus }> {
    return this.transitionApp.execute(user.id, id, body.to);
  }
}
