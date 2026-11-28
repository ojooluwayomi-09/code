import { Controller, Get, Global, Module } from '@nestjs/common';
import { platformRoutes, type FeatureFlags } from '@r2t/contracts';
import { Public } from '../security/decorators';
import { FeatureFlagsService } from './feature-flags.service';

@Controller()
class FeatureFlagsController {
  constructor(private readonly flags: FeatureFlagsService) {}

  @Public()
  @Get(platformRoutes.flags.path)
  all(): Promise<FeatureFlags> {
    return this.flags.all();
  }
}

@Global()
@Module({ controllers: [FeatureFlagsController], providers: [FeatureFlagsService], exports: [FeatureFlagsService] })
export class FeatureFlagsModule {}
