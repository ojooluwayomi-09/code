import { ErrorCode } from '@r2t/contracts';
import type { ApplyBlocker } from '@r2t/domain';
import { AppError } from '../../core/http/app-error';

export const applicationNotFound = () => new AppError(ErrorCode.APPLICATION_NOT_FOUND, 404, 'Application not found');
export const notAllowedForApplications = () =>
  new AppError(ErrorCode.NOT_A_SCHOOL_MEMBER, 403, "You don't have permission to manage candidates for this school");
export const alreadyApplied = () => new AppError(ErrorCode.ALREADY_APPLIED, 409, "You've already applied for this job");
export const jobNotAccepting = () => new AppError(ErrorCode.JOB_NOT_ACCEPTING, 409, 'This job is no longer accepting applications');
export const illegalMove = () => new AppError(ErrorCode.ILLEGAL_TRANSITION, 409, "That step isn't possible for this application right now");
/** Changed by someone else in the meantime (e.g. the teacher withdrew while the school was deciding). */
export const staleApplication = () => new AppError(ErrorCode.ILLEGAL_TRANSITION, 409, 'This application was just updated. Refresh to see the latest.');

const BLOCKER_TEXT: Record<ApplyBlocker, { path: string; message: string }> = {
  PROFILE: { path: 'profile', message: 'Create your teacher profile first' },
  SUBJECTS: { path: 'subjects', message: 'Add at least one subject you teach' },
  LOCATION: { path: 'location', message: 'Add your LGA' },
};
export const profileIncomplete = (blockers: ApplyBlocker[]) =>
  new AppError(ErrorCode.PROFILE_INCOMPLETE, 422, 'Finish your profile before applying', blockers.map((b) => BLOCKER_TEXT[b]));
export const jobNotFoundForCandidates = () => new AppError(ErrorCode.JOB_NOT_FOUND, 404, 'Job not found');
