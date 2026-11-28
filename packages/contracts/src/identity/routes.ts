import { z } from 'zod';
import { defineRoute } from '../common/route';
import { AuthProvidersSchema, ForgotPasswordSchema, ResetPasswordSchema, SignInSchema, SignUpSchema, VerifyEmailSchema } from './auth.schema';
import { ConfirmPhoneSchema, StartPhoneVerificationResponseSchema, StartPhoneVerificationSchema } from './otp.schema';
import { AuthResponseSchema, ChooseRolesRequestSchema, SessionUserSchema } from './session.schema';

const OkSchema = z.object({ ok: z.literal(true) });

/**
 * Sign-in is Google or email + password (decision 17). The phone number is verified separately,
 * by SMS code, and is required before applying for or publishing a job.
 */
export const identityRoutes = {
  providers: defineRoute({ method: 'GET', path: '/auth/providers', response: AuthProvidersSchema, auth: 'public' }),
  signUp: defineRoute({ method: 'POST', path: '/auth/signup', body: SignUpSchema, response: AuthResponseSchema, auth: 'public' }),
  signIn: defineRoute({ method: 'POST', path: '/auth/login', body: SignInSchema, response: AuthResponseSchema, auth: 'public' }),
  forgotPassword: defineRoute({ method: 'POST', path: '/auth/password/forgot', body: ForgotPasswordSchema, response: OkSchema, auth: 'public' }),
  resetPassword: defineRoute({ method: 'POST', path: '/auth/password/reset', body: ResetPasswordSchema, response: OkSchema, auth: 'public' }),
  /** Token from the link in the confirmation email. Works signed in or out. */
  verifyEmail: defineRoute({ method: 'POST', path: '/auth/email/verify', body: VerifyEmailSchema, response: OkSchema, auth: 'public' }),
  resendEmailVerification: defineRoute({ method: 'POST', path: '/auth/email/resend', response: OkSchema, auth: 'session' }),
  startPhoneVerification: defineRoute({ method: 'POST', path: '/auth/phone/start', body: StartPhoneVerificationSchema, response: StartPhoneVerificationResponseSchema, auth: 'session' }),
  confirmPhone: defineRoute({ method: 'POST', path: '/auth/phone/confirm', body: ConfirmPhoneSchema, response: SessionUserSchema, auth: 'session' }),
  refresh: defineRoute({ method: 'POST', path: '/auth/refresh', response: OkSchema, auth: 'public' }),
  logout: defineRoute({ method: 'POST', path: '/auth/logout', response: OkSchema, auth: 'public' }),
  me: defineRoute({ method: 'GET', path: '/auth/me', response: SessionUserSchema, auth: 'session' }),
  acceptTerms: defineRoute({ method: 'POST', path: '/auth/terms/accept', response: SessionUserSchema, auth: 'session' }),
  chooseRoles: defineRoute({ method: 'POST', path: '/auth/roles', body: ChooseRolesRequestSchema, response: SessionUserSchema, auth: 'session' }),
};

/** Google sign-in starts with a plain browser navigation (not an API call): <a href={GOOGLE_SIGN_IN_PATH}>. */
export const GOOGLE_SIGN_IN_PATH = '/api/v1/auth/google';

/** Cookie names are part of the contract: the web proxy reads them to redirect signed-out users. */
export const SESSION_COOKIES = { access: 'r2t_access', refresh: 'r2t_refresh' } as const;
/** Custom header required on every state-changing request (CSRF defence). */
export const CSRF_HEADER = 'x-r2t-csrf';
