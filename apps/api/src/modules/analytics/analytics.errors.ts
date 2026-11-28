import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const notFound = () => new AppError(ErrorCode.SCHOOL_NOT_FOUND, 404, 'School not found');
