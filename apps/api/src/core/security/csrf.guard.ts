import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { CSRF_HEADER, ErrorCode } from '@r2t/contracts';
import { AppError } from '../http/app-error';
import { SKIP_CSRF } from './decorators';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Every state-changing request must carry a custom header. Browsers can't add custom
 * headers cross-site without a CORS preflight, which our CORS policy rejects.
 * Together with SameSite=Lax cookies this blocks CSRF.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (SAFE.has(req.method) || req.headers[CSRF_HEADER] === '1') return true;
    if (this.reflector.getAllAndOverride<boolean>(SKIP_CSRF, [ctx.getHandler(), ctx.getClass()])) return true;
    throw new AppError(ErrorCode.FORBIDDEN, 403, 'Missing CSRF header');
  }
}
