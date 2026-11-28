import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SESSION_COOKIES, type Role } from '@r2t/contracts';
import { forbidden, unauthenticated } from '../http/app-error';
import { SESSION_VERIFIER, type AuthUser, type SessionVerifier } from './auth-user';
import { IS_PUBLIC, REQUIRED_ROLES } from './decorators';

/** Global guard: signed-in by default; @Public() opts out; @Roles() narrows. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(SESSION_VERIFIER) private readonly verifier: SessionVerifier,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = req.cookies?.[SESSION_COOKIES.access] as string | undefined;
    const user = token ? await this.verifier.verifyAccessToken(token) : null;
    if (user) req.user = user;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;
    if (!user) throw unauthenticated();

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(REQUIRED_ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (roles?.length && !roles.some((r) => user.roles.includes(r))) throw forbidden();
    return true;
  }
}
