import 'server-only';
import { interviewRoutes, type UpcomingInterview } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export async function getUpcomingInterviews(): Promise<UpcomingInterview[]> {
  return (await serverApi.call(interviewRoutes.upcoming).catch(() => ({ items: [] }))).items;
}
