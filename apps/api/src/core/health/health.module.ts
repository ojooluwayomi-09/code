import { Controller, Get, Module } from '@nestjs/common';
import { platformRoutes } from '@r2t/contracts';
import { PrismaService } from '../database/prisma.service';
import { Public } from '../security/decorators';

@Controller()
class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get(platformRoutes.health.path)
  async health(): Promise<{ status: 'ok'; db: 'up' | 'down' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'up' };
    } catch {
      return { status: 'ok', db: 'down' };
    }
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
