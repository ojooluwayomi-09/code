import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const schoolNotFound = () => new AppError(ErrorCode.SCHOOL_NOT_FOUND, 404, 'School not found');
export const notAllowedForSchool = () =>
  new AppError(ErrorCode.NOT_A_SCHOOL_MEMBER, 403, "You don't have permission to do this for this school");
export const verificationAlreadyRequested = () =>
  new AppError(ErrorCode.VERIFICATION_ALREADY_REQUESTED, 409, 'Verification is already in progress or complete');
