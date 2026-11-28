import 'server-only';
import { cache } from 'react';
import { ApiError } from '@r2t/api-client';
import { teacherRoutes, withParams, type PublicTeacherProfile, type TeacherProfile } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

/** The signed-in teacher's own profile, or null before they create one. */
export async function getMyTeacherProfile(): Promise<TeacherProfile | null> {
  return (await serverApi.call(teacherRoutes.getMine)).profile;
}

/** A public storefront, or null if it doesn't exist or is hidden. Cached per request (page + metadata share it). */
export const getPublicTeacherProfile = cache(async (slug: string): Promise<PublicTeacherProfile | null> => {
  try {
    return await serverApi.call(withParams(teacherRoutes.publicProfile, { slug }));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
});
