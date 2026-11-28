import { z } from 'zod';
import { defineRoute } from '../common/route';
import { AddPortfolioItemSchema, PublicTeacherProfileSchema, SaveTeacherProfileSchema, SetAssetSchema, TeacherProfileSchema } from './profile.schema';

export const teacherRoutes = {
  /**
   * The signed-in teacher's profile; `profile` is null before they create one.
   * Wrapped in an object because a bare JSON `null` body is not reliably sent by HTTP frameworks.
   */
  getMine: defineRoute({ method: 'GET', path: '/teachers/me', response: z.object({ profile: TeacherProfileSchema.nullable() }), auth: 'session' }),
  saveMine: defineRoute({ method: 'PUT', path: '/teachers/me', body: SaveTeacherProfileSchema, response: TeacherProfileSchema, auth: 'session' }),
  /** Profile photo / video file (from a completed upload). Requires a saved profile. */
  setPhoto: defineRoute({ method: 'PUT', path: '/teachers/me/photo', body: SetAssetSchema, response: TeacherProfileSchema, auth: 'session' }),
  setVideo: defineRoute({ method: 'PUT', path: '/teachers/me/video', body: SetAssetSchema, response: TeacherProfileSchema, auth: 'session' }),
  addPortfolioItem: defineRoute({ method: 'POST', path: '/teachers/me/portfolio', body: AddPortfolioItemSchema, response: TeacherProfileSchema, auth: 'session' }),
  removePortfolioItem: defineRoute({ method: 'DELETE', path: '/teachers/me/portfolio/:itemId', response: TeacherProfileSchema, auth: 'session' }),
  publicProfile: defineRoute({ method: 'GET', path: '/teachers/public/:slug', response: PublicTeacherProfileSchema, auth: 'public' }),
};
