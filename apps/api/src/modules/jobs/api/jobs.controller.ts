import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import {
  jobRoutes as routes, type ChangeJobStatus, type Job, type PublicJob, type PublicJobsQuery, type SalaryBenchmark,
  type SalaryBenchmarkQuery, type SaveJob,
} from '@r2t/contracts';
import { ZodBody, ZodQuery } from '../../../core/http/zod-body.pipe';
import { CurrentUser, Public, Roles, type AuthUser } from '../../../core/security';
import {
  ChangeJobStatusUseCase, CreateJobUseCase, GetJobUseCase, ListSchoolJobsUseCase, UpdateJobUseCase,
} from '../use-cases/manage-jobs.use-cases';
import { GetPublicJobUseCase, GetSalaryBenchmarkUseCase, ListPublicJobsUseCase } from '../use-cases/public-jobs.use-cases';

/**
 * Route ORDER matters: `/jobs/public` must be declared before `/jobs/:jobId`,
 * otherwise "public" would be treated as a job ID.
 */
@Controller()
export class JobsController {
  constructor(
    private readonly listPublic: ListPublicJobsUseCase,
    private readonly getPublic: GetPublicJobUseCase,
    private readonly benchmark: GetSalaryBenchmarkUseCase,
    private readonly listForSchool: ListSchoolJobsUseCase,
    private readonly getJob: GetJobUseCase,
    private readonly createJob: CreateJobUseCase,
    private readonly updateJob: UpdateJobUseCase,
    private readonly changeStatus: ChangeJobStatusUseCase,
  ) {}

  // ---- Anyone ----
  @Public()
  @Get(routes.publicList.path)
  publicList(@Query(new ZodQuery(routes.publicList.query)) q: PublicJobsQuery) {
    return this.listPublic.execute(q);
  }

  @Public()
  @Get(routes.publicJob.path)
  publicJob(@Param('slug') slug: string): Promise<PublicJob> {
    return this.getPublic.execute(slug);
  }

  @Public()
  @Get(routes.salaryBenchmark.path)
  salary(@Query(new ZodQuery(routes.salaryBenchmark.query)) q: SalaryBenchmarkQuery): Promise<SalaryBenchmark> {
    return this.benchmark.execute(q);
  }

  // ---- School team ----
  @Roles('SCHOOL_MEMBER')
  @Get(routes.listForSchool.path)
  async list(@CurrentUser() user: AuthUser, @Param('schoolId', ParseUUIDPipe) schoolId: string): Promise<{ items: Job[] }> {
    return { items: await this.listForSchool.execute(user.id, schoolId) };
  }

  @Roles('SCHOOL_MEMBER')
  @Post(routes.create.path)
  create(@CurrentUser() user: AuthUser, @Param('schoolId', ParseUUIDPipe) schoolId: string, @Body(new ZodBody(routes.create.body)) body: SaveJob): Promise<Job> {
    return this.createJob.execute(user.id, schoolId, body);
  }

  @Roles('SCHOOL_MEMBER')
  @Get(routes.get.path)
  get(@CurrentUser() user: AuthUser, @Param('jobId', ParseUUIDPipe) jobId: string): Promise<Job> {
    return this.getJob.execute(user.id, jobId);
  }

  @Roles('SCHOOL_MEMBER')
  @Put(routes.update.path)
  update(@CurrentUser() user: AuthUser, @Param('jobId', ParseUUIDPipe) jobId: string, @Body(new ZodBody(routes.update.body)) body: SaveJob): Promise<Job> {
    return this.updateJob.execute(user.id, jobId, body);
  }

  @Roles('SCHOOL_MEMBER')
  @Post(routes.changeStatus.path)
  status(@CurrentUser() user: AuthUser, @Param('jobId', ParseUUIDPipe) jobId: string, @Body(new ZodBody(routes.changeStatus.body)) body: ChangeJobStatus): Promise<Job> {
    return this.changeStatus.execute(user.id, jobId, body);
  }
}
