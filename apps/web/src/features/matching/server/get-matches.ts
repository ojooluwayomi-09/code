import 'server-only';
import { matchingRoutes, withParams, type JobsForMe, type SuggestedTeacher } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export function getJobsForMe(): Promise<JobsForMe> {
  return serverApi.call(matchingRoutes.jobsForMe);
}

export async function getSuggestedTeachers(jobId: string): Promise<SuggestedTeacher[]> {
  return (await serverApi.call(withParams(matchingRoutes.suggestedTeachers, { jobId }))).items;
}
