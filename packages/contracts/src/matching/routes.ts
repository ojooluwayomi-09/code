import { z } from 'zod';
import { defineRoute } from '../common/route';
import { JobsForMeSchema, SuggestedTeacherSchema } from './match.schema';

export const matchingRoutes = {
  /** Open jobs that fit the signed-in teacher, best first. */
  jobsForMe: defineRoute({ method: 'GET', path: '/matching/jobs-for-me', response: JobsForMeSchema, auth: 'session' }),
  /** Teachers with public profiles who fit a job (excluding those who already applied), best first. */
  suggestedTeachers: defineRoute({
    method: 'GET', path: '/matching/jobs/:jobId/teachers', response: z.object({ items: z.array(SuggestedTeacherSchema) }), auth: 'session',
  }),
};
