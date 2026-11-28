import 'server-only';
import { ApiError } from '@r2t/api-client';
import { verificationRoutes, withParams, type CheckReview, type MyVerification, type ReviewQueue, type SchoolReview } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

const nullOn404 = async <T,>(p: Promise<T>): Promise<T | null> => {
  try { return await p; } catch (err) { if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null; throw err; }
};

export const getMyVerification = (): Promise<MyVerification> => serverApi.call(verificationRoutes.mine);
export const getReviewQueue = (): Promise<ReviewQueue> => serverApi.call(verificationRoutes.queue);
/** Opening a check is logged by the API. */
export const getCheckForReview = (checkId: string): Promise<CheckReview | null> => nullOn404(serverApi.call(withParams(verificationRoutes.check, { checkId })));
export const getSchoolForReview = (schoolId: string): Promise<SchoolReview | null> => nullOn404(serverApi.call(withParams(verificationRoutes.school, { schoolId })));
