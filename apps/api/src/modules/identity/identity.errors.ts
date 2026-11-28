import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const otpExpired = () => new AppError(ErrorCode.OTP_EXPIRED, 400, 'That code has expired. Request a new one.');
export const otpInvalid = () => new AppError(ErrorCode.OTP_INVALID, 400, 'That code is not correct.');
export const otpTooManyAttempts = () => new AppError(ErrorCode.OTP_TOO_MANY_ATTEMPTS, 429, 'Too many wrong codes. Request a new one.');
export const otpRateLimited = (retryInSeconds: number) =>
  new AppError(ErrorCode.RATE_LIMITED, 429, `Please wait ${retryInSeconds}s before requesting another code.`);
export const termsRequired = () => new AppError(ErrorCode.TERMS_REQUIRED, 422, 'Please accept the terms to create your account.');
export const accountSuspended = () => new AppError(ErrorCode.ACCOUNT_SUSPENDED, 403, 'This account is suspended. Contact support.');
export const sessionInvalid = () => new AppError(ErrorCode.SESSION_INVALID, 401, 'Your session has ended. Please sign in again.');
export const invalidCredentials = () => new AppError(ErrorCode.INVALID_CREDENTIALS, 401, 'That email and password combination is not right.');
export const emailInUse = () => new AppError(ErrorCode.EMAIL_IN_USE, 409, 'An account with this email already exists. Sign in instead, or reset your password.', [{ path: 'email', message: 'Already registered' }]);
export const phoneInUse = () => new AppError(ErrorCode.PHONE_IN_USE, 409, 'This number is already verified on another account.', [{ path: 'phone', message: 'Already in use' }]);
export const tokenInvalid = () => new AppError(ErrorCode.TOKEN_INVALID, 400, 'This link is invalid or has expired. Request a new one.');
export const verificationRequired = (missing: ('email' | 'phone')[]) =>
  new AppError(ErrorCode.VERIFICATION_REQUIRED, 403, `Verify your ${missing.join(' and ')} first.`, missing.map((m) => ({ path: m, message: m === 'email' ? 'Confirm your email address' : 'Verify your phone number' })));
export const googleNotConfigured = () => new AppError(ErrorCode.NOT_FOUND, 404, 'Google sign-in is not set up');
