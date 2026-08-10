import { PartialType } from '@nestjs/swagger';
import { CreateMasterUsageConfigDto } from './create-master-usage-config.dto';

export class UpdateMasterUsageConfigDto extends PartialType(CreateMasterUsageConfigDto) {}
