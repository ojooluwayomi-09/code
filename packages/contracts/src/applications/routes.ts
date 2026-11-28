import { z } from 'zod';
import { defineRoute } from '../common/route';
import {
  AddApplicationNoteSchema, ApplicationCountsSchema, ApplicationNoteSchema, ApplicationStatusSchema, ApplyToJobSchema,
  CandidateDetailSchema, CandidateSummarySchema, TeacherApplicationSchema, TransitionApplicationSchema,
} from './application.schema';

export const applicationRoutes = {
  // Teacher
  apply: defineRoute({ method: 'POST', path: '/applications', body: ApplyToJobSchema, response: TeacherApplicationSchema, auth: 'session' }),
  mine: defineRoute({ method: 'GET', path: '/applications/mine', response: z.object({ items: z.array(TeacherApplicationSchema) }), auth: 'session' }),

  // School team
  forJob: defineRoute({ method: 'GET', path: '/jobs/:jobId/applications', response: z.object({ items: z.array(CandidateSummarySchema) }), auth: 'session' }),
  countsForSchool: defineRoute({ method: 'GET', path: '/schools/:schoolId/application-counts', response: ApplicationCountsSchema, auth: 'session' }),
  /** Opening a new application marks it VIEWED (the teacher sees "Viewed" in their tracker). */
  detail: defineRoute({ method: 'GET', path: '/applications/:applicationId', response: CandidateDetailSchema, auth: 'session' }),
  addNote: defineRoute({ method: 'POST', path: '/applications/:applicationId/notes', body: AddApplicationNoteSchema, response: z.object({ notes: z.array(ApplicationNoteSchema) }), auth: 'session' }),

  // Either side (teacher: withdraw / accept offer; school: shortlist … hire / decline)
  transition: defineRoute({
    method: 'POST',
    path: '/applications/:applicationId/transition',
    body: TransitionApplicationSchema,
    response: z.object({ id: z.string(), status: ApplicationStatusSchema }),
    auth: 'session',
  }),
};
