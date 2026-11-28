import { z } from 'zod';

const Email = z.string().trim().toLowerCase().email('Enter a valid email address').max(200);
/** At least 8 characters. Long passphrases are welcome. */
export const PasswordSchema = z.string().min(8, 'Use at least 8 characters').max(128, 'Use 128 characters or fewer');

export const SignUpSchema = z.object({
  email: Email,
  password: PasswordSchema,
  /** NDPA consent; also covers teacher profiles being publicly visible (can be turned off). */
  acceptTerms: z.literal(true, { message: 'Please accept the terms to create your account' }),
});
export type SignUpRequest = z.input<typeof SignUpSchema>;

export const SignInSchema = z.object({ email: Email, password: z.string().min(1, 'Enter your password').max(128) });
export type SignInRequest = z.input<typeof SignInSchema>;

export const ForgotPasswordSchema = z.object({ email: Email });
export const ResetPasswordSchema = z.object({ token: z.string().min(20).max(200), password: PasswordSchema });
export const VerifyEmailSchema = z.object({ token: z.string().min(20).max(200) });

/** Which sign-in methods this server offers (Google appears only when configured). */
export const AuthProvidersSchema = z.object({ google: z.boolean() });
export type AuthProviders = z.infer<typeof AuthProvidersSchema>;
