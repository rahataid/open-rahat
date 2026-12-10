import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ReadinessService } from './readiness.service';
import { ReadyController } from './ready.controller';

@Module({
  controllers: [HealthController, ReadyController],
  providers: [ReadinessService],
})
export class AppModule {}
