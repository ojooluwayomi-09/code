import 'server-only';
import { cache } from 'react';
import { ApiError } from '@r2t/api-client';
import { jobRoutes, withParams, withQuery, type Job, type PublicJob, type PublicJobsQuery } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

const nullOn404 = async <T,>(p: Promise<T>): Promise<T | null> => {
  try {
    return await p;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
    throw err;
  }
};

export async function getSchoolJobs(schoolId: string): Promise<Job[]> {
  return (await serverApi.call(withParams(jobRoutes.listForSchool, { schoolId }))).items;
}

export const getJob = (jobId: string): Promise<Job | null> => nullOn404(serverApi.call(withParams(jobRoutes.get, { jobId })));

/** Cached per request so the page and its metadata share one call. */
export const getPublicJob = cache((slug: string): Promise<PublicJob | null> => nullOn404(serverApi.call(withParams(jobRoutes.publicJob, { slug }))));

export function getPublicJobs(q: Partial<Record<keyof PublicJobsQuery, string>>) {
  return serverApi.call(withQuery(jobRoutes.publicList, q));
}
