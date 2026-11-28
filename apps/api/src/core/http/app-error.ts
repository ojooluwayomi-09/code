import { ErrorCode } from '@r2t/contracts';

/**
 * Throw this (or a subclass) from use cases. The exception filter turns it into a
 * problem+json response with a stable `code` the UI can rely on.
 */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly status: number,
    message: string,
    public readonly errors?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

export const unauthenticated = (message = 'Please sign in') => new AppError(ErrorCode.UNAUTHENTICATED, 401, message);
export const forbidden = (message = 'You do not have access to this') => new AppError(ErrorCode.FORBIDDEN, 403, message);
export const notFound = (message = 'Not found') => new AppError(ErrorCode.NOT_FOUND, 404, message);
