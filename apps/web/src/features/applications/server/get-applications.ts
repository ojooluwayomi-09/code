import 'server-only';
import { ApiError } from '@r2t/api-client';
import { applicationRoutes, withParams, type ApplicationCounts, type CandidateDetail, type CandidateSummary, type TeacherApplication } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export async function getMyApplications(): Promise<TeacherApplication[]> {
  return (await serverApi.call(applicationRoutes.mine)).items;
}

export async function getCandidates(jobId: string): Promise<CandidateSummary[]> {
  return (await serverApi.call(withParams(applicationRoutes.forJob, { jobId }))).items;
}

export async function getApplicationCounts(schoolId: string): Promise<ApplicationCounts['counts']> {
  return (await serverApi.call(withParams(applicationRoutes.countsForSchool, { schoolId }))).counts;
}

/** Null if it doesn't exist or isn't this school's. Opening it marks a new application "Viewed". */
export async function getCandidate(applicationId: string): Promise<CandidateDetail | null> {
  try {
    return await serverApi.call(withParams(applicationRoutes.detail, { applicationId }));
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
    throw err;
  }
}
