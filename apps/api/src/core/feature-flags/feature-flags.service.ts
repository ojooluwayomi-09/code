import { Injectable } from '@nestjs/common';
import { FEATURE_FLAG_DEFAULTS, type FeatureFlagKey, type FeatureFlags } from '@r2t/contracts';
import { PrismaService } from '../database/prisma.service';

const CACHE_MS = 30_000;

@Injectable()
export class FeatureFlagsService {
  private cache: { at: number; flags: FeatureFlags } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async all(): Promise<FeatureFlags> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.flags;
    const rows = await this.prisma.featureFlag.findMany({ select: { key: true, enabled: true } });
    const flags: FeatureFlags = { ...FEATURE_FLAG_DEFAULTS };
    for (const row of rows) flags[row.key] = row.enabled;
    this.cache = { at: Date.now(), flags };
    return flags;
  }

  async isEnabled(key: FeatureFlagKey): Promise<boolean> {
    return (await this.all())[key] ?? FEATURE_FLAG_DEFAULTS[key];
  }
}
