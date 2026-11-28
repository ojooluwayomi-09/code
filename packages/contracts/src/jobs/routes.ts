import { z } from 'zod';
import { cursorPage } from '../common/pagination';
import { defineRoute } from '../common/route';
import {
  ChangeJobStatusSchema, JobSchema, PublicJobSchema, PublicJobsQuerySchema, SalaryBenchmarkQuerySchema, SalaryBenchmarkSchema, SaveJobSchema,
} from './job.schema';

export const jobRoutes = {
  // School team (SCHOOL_MEMBER; per-school permissions checked in the API)
  listForSchool: defineRoute({ method: 'GET', path: '/schools/:schoolId/jobs', response: z.object({ items: z.array(JobSchema) }), auth: 'session' }),
  create: defineRoute({ method: 'POST', path: '/schools/:schoolId/jobs', body: SaveJobSchema, response: JobSchema, auth: 'session' }),
  get: defineRoute({ method: 'GET', path: '/jobs/:jobId', response: JobSchema, auth: 'session' }),
  update: defineRoute({ method: 'PUT', path: '/jobs/:jobId', body: SaveJobSchema, response: JobSchema, auth: 'session' }),
  changeStatus: defineRoute({ method: 'POST', path: '/jobs/:jobId/status', body: ChangeJobStatusSchema, response: JobSchema, auth: 'session' }),

  // Anyone
  publicList: defineRoute({ method: 'GET', path: '/jobs/public', query: PublicJobsQuerySchema, response: cursorPage(PublicJobSchema), auth: 'public' }),
  publicJob: defineRoute({ method: 'GET', path: '/jobs/public/:slug', response: PublicJobSchema, auth: 'public' }),
  salaryBenchmark: defineRoute({ method: 'GET', path: '/salary-benchmarks', query: SalaryBenchmarkQuerySchema, response: SalaryBenchmarkSchema, auth: 'public' }),
};
