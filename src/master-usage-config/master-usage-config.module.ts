import { Module } from '@nestjs/common';
import { MasterUsageConfigService } from './master-usage-config.service';
import { MasterUsageConfigController } from './master-usage-config.controller';

@Module({
  controllers: [MasterUsageConfigController],
  providers: [MasterUsageConfigService],
  exports: [MasterUsageConfigService],
})
export class MasterUsageConfigModule {}
