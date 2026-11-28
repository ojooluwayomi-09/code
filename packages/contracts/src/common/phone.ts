import { z } from 'zod';

/** Nigerian mobile numbers, normalised to E.164: +234 followed by 10 digits starting 7, 8 or 9. */
const E164_NG = /^\+234[789][01]\d{8}$/;

export function normalizeNigerianPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  let candidate: string;
  if (digits.startsWith('+234')) candidate = digits;
  else if (digits.startsWith('234')) candidate = `+${digits}`;
  else if (digits.startsWith('0') && digits.length === 11) candidate = `+234${digits.slice(1)}`;
  else return null;
  return E164_NG.test(candidate) ? candidate : null;
}

export const NigerianPhoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizeNigerianPhone(value);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid Nigerian mobile number' });
      return z.NEVER;
    }
    return normalized;
  });
export type NigerianPhone = z.output<typeof NigerianPhoneSchema>;
