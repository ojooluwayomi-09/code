import { FEATURE_FLAG_DEFAULTS, type FeatureFlagKey } from '@r2t/contracts';
import type { PrismaService } from '../database/prisma.service';

/** Human descriptions for every flag. Keys come from contracts, so a new flag must be described here. */
const DESCRIPTIONS: Record<FeatureFlagKey, { description: string; owner: string }> = {
  'gigs.enabled': { description: 'On-demand teacher gigs marketplace', owner: 'product' },
  'billing.paidPlans': { description: 'Paid termly school plans (free pilot until on)', owner: 'product' },
  'verification.autoIdCheck': { description: 'Automated NIN check via Dojah (ADR 0006)', owner: 'trust' },
  'notifications.whatsapp': { description: 'Send notifications over WhatsApp', owner: 'platform' },
  'matching.weightsV2': { description: 'Experimental match weights', owner: 'product' },
  'cities.LA': { description: 'Lagos is open for sign-ups and jobs', owner: 'ops' },
};

/** Creates missing flags with their defaults. Never overwrites a value ops changed. */
export async function seedFeatureFlags(prisma: Pick<PrismaService, 'featureFlag'>): Promise<number> {
  const keys = Object.keys(FEATURE_FLAG_DEFAULTS) as FeatureFlagKey[];
  for (const key of keys) {
    await prisma.featureFlag.upsert({
      where: { key },
      update: {},
      create: { key, enabled: FEATURE_FLAG_DEFAULTS[key], ...DESCRIPTIONS[key] },
    });
  }
  return keys.length;
}
