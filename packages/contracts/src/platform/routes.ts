import { z } from 'zod';
import { defineRoute } from '../common/route';

export const FeatureFlagsResponseSchema = z.record(z.string(), z.boolean());
export type FeatureFlags = z.infer<typeof FeatureFlagsResponseSchema>;

export const platformRoutes = {
  health: defineRoute({ method: 'GET', path: '/health', response: z.object({ status: z.literal('ok'), db: z.enum(['up', 'down']) }), auth: 'public' }),
  flags: defineRoute({ method: 'GET', path: '/flags', response: FeatureFlagsResponseSchema, auth: 'public' }),
};

/** Every flag the product knows about, with its safe default when the DB has no row. */
export const FEATURE_FLAG_DEFAULTS = {
  'gigs.enabled': false,
  'billing.paidPlans': false,
  'verification.autoIdCheck': false,
  'notifications.whatsapp': false,
  'matching.weightsV2': false,
  'cities.LA': true,
} as const satisfies Record<string, boolean>;
export type FeatureFlagKey = keyof typeof FEATURE_FLAG_DEFAULTS;
