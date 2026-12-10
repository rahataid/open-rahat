import { Controller, Get, Res } from '@nestjs/common';
import type { ReadyResponse } from '@openrahat/contracts';
import { ReadinessService } from './readiness.service';

/** Says whether the API can serve. It never says why not. */
@Controller('v1/ready')
export class ReadyController {
  constructor(private readonly readiness: ReadinessService) {}

  @Get()
  async getReadiness(
    @Res({ passthrough: true }) response: { status(code: number): unknown },
  ): Promise<ReadyResponse> {
    const ready = await this.readiness.isReady();
    response.status(ready ? 200 : 503);
    return { status: ready ? 'ready' : 'unavailable' };
  }
}
