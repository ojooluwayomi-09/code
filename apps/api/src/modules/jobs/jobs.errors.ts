import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const jobNotFound = () => new AppError(ErrorCode.JOB_NOT_FOUND, 404, 'Job not found');
export const notAllowedForJobs = () => new AppError(ErrorCode.NOT_A_SCHOOL_MEMBER, 403, "You don't have permission to manage jobs for this school");
export const illegalJobMove = (from: string, to: string) =>
  new AppError(ErrorCode.ILLEGAL_TRANSITION, 409, `A ${from.toLowerCase()} job can't be moved to ${to.toLowerCase()}`);
export const jobFilled = () => new AppError(ErrorCode.ILLEGAL_TRANSITION, 409, 'This job has been filled and can no longer be edited');
export const closingDateInPast = () =>
  new AppError(ErrorCode.JOB_INCOMPLETE, 422, 'The closing date has passed. Change it before opening the job.', [
    { path: 'closesAt', message: 'Pick a date from today onwards' },
  ]);
