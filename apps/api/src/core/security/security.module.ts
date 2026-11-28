import { type DynamicModule, Module, type Type } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CsrfGuard } from './csrf.guard';
import { SessionGuard } from './session.guard';

/**
 * Global guards, in order: rate limit → CSRF → session/roles.
 * `sessionProvider` is whichever module exports SESSION_VERIFIER (today: identity).
 * Core never imports identity directly; app.module wires them together.
 */
@Module({})
export class SecurityModule {
  static forRoot(options: { sessionProvider: Type<unknown> }): DynamicModule {
    return {
      module: SecurityModule,
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]), options.sessionProvider],
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: CsrfGuard },
        { provide: APP_GUARD, useClass: SessionGuard },
      ],
    };
  }
}
