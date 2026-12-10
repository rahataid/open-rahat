import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@openrahat/contracts';

/** Liveness only. It reports nothing about configuration or dependencies. */
@Controller('v1/health')
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return { status: 'ok', service: 'openrahat-api' };
  }
}
