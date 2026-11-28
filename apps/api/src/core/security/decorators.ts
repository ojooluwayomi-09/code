import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '@r2t/contracts';
import type { AuthUser } from './auth-user';

export const IS_PUBLIC = 'r2t:isPublic';
export const REQUIRED_ROLES = 'r2t:roles';
export const SKIP_CSRF = 'r2t:skipCsrf';

/** Route works without a session. Everything else requires one by default. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/**
 * Skip the CSRF header check. ONLY for routes authorised by a signed token in the URL
 * (e.g. local storage upload links), never for cookie-authenticated routes.
 */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF, true);
/** Route requires at least one of these roles. */
export const Roles = (...roles: Role[]) => SetMetadata(REQUIRED_ROLES, roles);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!req.user) throw new Error('CurrentUser used on a public route');
  return req.user;
});

/** For @Public() routes that behave differently when someone is signed in: the user, or undefined. */
export const OptionalUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser | undefined =>
  ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user);
