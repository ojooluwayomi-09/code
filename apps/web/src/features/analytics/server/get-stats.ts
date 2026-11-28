import 'server-only';
import { analyticsRoutes, withParams, type JobViewStats, type TeacherViewStats } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export function getMyProfileViews(): Promise<TeacherViewStats> {
  return serverApi.call(analyticsRoutes.myProfileViews);
}

export async function getSchoolJobViews(schoolId: string): Promise<JobViewStats['stats']> {
  return (await serverApi.call(withParams(analyticsRoutes.schoolJobViews, { schoolId }))).stats;
}
