import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const uploadNotFound = () => new AppError(ErrorCode.UPLOAD_NOT_FOUND, 404, 'Upload not found');
export const fileNotArrived = () => new AppError(ErrorCode.UPLOAD_NOT_FOUND, 409, "The file hasn't finished uploading. Please try again.");
export const uploadInvalid = (message: string) => new AppError(ErrorCode.UPLOAD_INVALID, 422, message);
