import { ApiError } from '@r2t/api-client';
import { ErrorCode } from '@r2t/contracts';

/** True when an action was blocked because the account isn't verified yet (show a link to /account/verify). */
export const isVerificationRequired = (err: unknown): boolean => err instanceof ApiError && err.code === ErrorCode.VERIFICATION_REQUIRED;
