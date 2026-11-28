import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { ErrorCode, type ProblemDetails } from '@r2t/contracts';
import { AppError } from './app-error';

/** Converts every error into RFC 7807 problem+json with a stable error code. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const body = this.toProblem(exception);
    if (body.status >= 500) this.logger.error(exception);
    res.status(body.status).type('application/problem+json').json(body);
  }

  private toProblem(exception: unknown): ProblemDetails {
    if (exception instanceof AppError) {
      return { type: 'about:blank', title: exception.message, status: exception.status, code: exception.code, errors: exception.errors };
    }
    if (exception instanceof ThrottlerException) {
      return { type: 'about:blank', title: 'Too many requests, please slow down', status: 429, code: ErrorCode.RATE_LIMITED };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code = status === 400 ? ErrorCode.VALIDATION_FAILED : status === 404 ? ErrorCode.NOT_FOUND : status === 401 ? ErrorCode.UNAUTHENTICATED : status === 403 ? ErrorCode.FORBIDDEN : ErrorCode.INTERNAL;
      return { type: 'about:blank', title: exception.message, status, code };
    }
    return { type: 'about:blank', title: 'Something went wrong', status: 500, code: ErrorCode.INTERNAL };
  }
}
