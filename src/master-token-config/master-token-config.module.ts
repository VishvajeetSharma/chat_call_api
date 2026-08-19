import { Module } from '@nestjs/common';
import { MasterTokenConfigService } from './master-token-config.service';
import { MasterTokenConfigController } from './master-token-config.controller';

@Module({
  controllers: [MasterTokenConfigController],
  providers: [MasterTokenConfigService],
  exports: [MasterTokenConfigService],
})
export class MasterTokenConfigModule {}
