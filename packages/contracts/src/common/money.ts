import { z } from 'zod';

/** All money is stored and sent as integer kobo (₦1 = 100 kobo). Format only at the UI edge. */
export const KoboSchema = z.number().int().nonnegative();
export type Kobo = z.infer<typeof KoboSchema>;

export const nairaToKobo = (naira: number): Kobo => Math.round(naira * 100);
export const koboToNaira = (kobo: Kobo): number => kobo / 100;

export const SalaryRangeSchema = z
  .object({ minKobo: KoboSchema, maxKobo: KoboSchema })
  .refine((r) => r.maxKobo >= r.minKobo, { message: 'maxKobo must be ≥ minKobo', path: ['maxKobo'] });
export type SalaryRange = z.infer<typeof SalaryRangeSchema>;
