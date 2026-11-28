import { z } from 'zod';
import { NigerianPhoneSchema } from '../common/phone';

/** Bump when the terms/privacy policy change; users re-consent on next sign-in. */
export const CURRENT_TERMS_VERSION = '2026-11-v1';

export const OTP_LENGTH = 6;

/** Phone verification (ADR 0004 revised): a code is texted to the number to prove it's yours. */
export const StartPhoneVerificationSchema = z.object({ phone: NigerianPhoneSchema });
export type StartPhoneVerificationRequest = z.input<typeof StartPhoneVerificationSchema>;

export const StartPhoneVerificationResponseSchema = z.object({
  expiresInSeconds: z.number().int(),
  resendInSeconds: z.number().int(),
});
export type StartPhoneVerificationResponse = z.infer<typeof StartPhoneVerificationResponseSchema>;

export const ConfirmPhoneSchema = z.object({
  phone: NigerianPhoneSchema,
  code: z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code`),
});
export type ConfirmPhoneRequest = z.input<typeof ConfirmPhoneSchema>;
