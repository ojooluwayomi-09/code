import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const jobNotFound = () => new AppError(ErrorCode.JOB_NOT_FOUND, 404, 'Job not found');
export const notAllowed = () => new AppError(ErrorCode.NOT_A_SCHOOL_MEMBER, 403, "You don't have permission to see suggestions for this school");
