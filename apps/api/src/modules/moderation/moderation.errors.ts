import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const targetNotFound = () => new AppError(ErrorCode.REPORT_TARGET_NOT_FOUND, 404, "We couldn't find what you're reporting. It may have been removed.");
export const alreadyReported = () => new AppError(ErrorCode.ALREADY_REPORTED, 409, "You've already reported this. Our team will review it.");
export const cannotReportSelf = () => new AppError(ErrorCode.CANNOT_REPORT_SELF, 422, "You can't report your own profile, jobs or messages.");
export const reportLimitReached = () => new AppError(ErrorCode.REPORT_LIMIT_REACHED, 429, "You've sent a lot of reports today. Please try again tomorrow.");
export const caseNotFound = () => new AppError(ErrorCode.REPORT_CASE_NOT_FOUND, 404, 'Not found');
export const notApplicable = () => new AppError(ErrorCode.NOT_AWAITING_REVIEW, 409, "That decision doesn't apply right now. Refresh to see where things stand.");
export const ownCase = () => new AppError(ErrorCode.FORBIDDEN, 403, "You can't decide on reports about yourself or your own school");
