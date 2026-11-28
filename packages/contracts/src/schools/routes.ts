import { z } from 'zod';
import { defineRoute } from '../common/route';
import { RequestSchoolVerificationSchema, SaveSchoolSchema, SchoolSchema } from './school.schema';

export const schoolRoutes = {
  /** Schools the signed-in user belongs to. */
  listMine: defineRoute({ method: 'GET', path: '/schools/mine', response: z.array(SchoolSchema), auth: 'session' }),
  /** Create a school; the creator becomes its OWNER. */
  create: defineRoute({ method: 'POST', path: '/schools', body: SaveSchoolSchema, response: SchoolSchema, auth: 'session' }),
  update: defineRoute({ method: 'PUT', path: '/schools/:schoolId', body: SaveSchoolSchema, response: SchoolSchema, auth: 'session' }),
  requestVerification: defineRoute({
    method: 'POST', path: '/schools/:schoolId/verification', body: RequestSchoolVerificationSchema, response: SchoolSchema, auth: 'session',
  }),
};
