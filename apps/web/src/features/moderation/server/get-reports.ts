import 'server-only';
import { ApiError } from '@r2t/api-client';
import { moderationRoutes, withParams, type ReportCase, type ReportQueue } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export const getReportQueue = (): Promise<ReportQueue> => serverApi.call(moderationRoutes.queue);

export async function getReportCase(targetType: string, targetId: string): Promise<ReportCase | null> {
  try {
    return await serverApi.call(withParams(moderationRoutes.getCase, { targetType, targetId }));
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
    throw err;
  }
}
