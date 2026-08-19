import { PartialType } from '@nestjs/swagger';
import { CreateMasterTokenConfigDto } from './create-master-token-config.dto';

export class UpdateMasterTokenConfigDto extends PartialType(CreateMasterTokenConfigDto) {}
