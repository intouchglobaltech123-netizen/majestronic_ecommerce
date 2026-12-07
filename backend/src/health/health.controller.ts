import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private db: PrismaService) {}

  /** For the hosting platform's health check: 200 when the API and database are up. */
  @Get()
  async check() {
    try {
      await this.db.$queryRaw`SELECT 1`;
      return { ok: true, time: new Date().toISOString() };
    } catch {
      throw new ServiceUnavailableException({ ok: false, message: 'Database unavailable' });
    }
  }
}
