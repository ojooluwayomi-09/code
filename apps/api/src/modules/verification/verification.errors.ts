import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const alreadyVerified = () => new AppError(ErrorCode.ALREADY_VERIFIED, 409, 'This document is already verified');
export const checkNotFound = () => new AppError(ErrorCode.CHECK_NOT_FOUND, 404, 'Not found');
export const notAwaitingReview = () => new AppError(ErrorCode.NOT_AWAITING_REVIEW, 409, 'This has already been decided');
export const ownCheck = () => new AppError(ErrorCode.FORBIDDEN, 403, "You can't review your own documents");
export const needsProfile = () => new AppError(ErrorCode.PROFILE_INCOMPLETE, 422, 'Create your teacher profile first');
