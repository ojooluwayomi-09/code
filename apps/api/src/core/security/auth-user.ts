import type { Role } from '@r2t/contracts';

/** What every request knows about the signed-in user (attached as req.user). */
export interface AuthUser {
  id: string;
  roles: Role[];
}

/**
 * Port implemented by the identity module. Core's guard depends on this interface,
 * never on identity's internals, so identity can change how sessions work freely.
 */
export interface SessionVerifier {
  verifyAccessToken(token: string): Promise<AuthUser | null>;
}
export const SESSION_VERIFIER = Symbol('SESSION_VERIFIER');
