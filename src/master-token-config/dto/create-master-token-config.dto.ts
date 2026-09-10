import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { ConfigStatus, FeatureName, UsageUnit } from '../../common/enums';

export class CreateMasterTokenConfigDto {
  @ApiProperty({ enum: FeatureName, example: FeatureName.VOICE_CALL })
  @IsEnum(FeatureName, { message: 'feature_name must be one of: voice_call, video_call, chat_message' })
  @IsNotEmpty({ message: 'feature_name is required' })
  feature_name!: FeatureName;

  @ApiProperty({ enum: UsageUnit, example: UsageUnit.SECOND })
  @IsEnum(UsageUnit, { message: 'usage_unit must be one of: minute, message, second' })
  @IsNotEmpty({ message: 'usage_unit is required' })
  usage_unit!: UsageUnit;

  @ApiProperty({ example: 2.5, description: 'Tokens required for one unit of usage (up to 2 decimal places)' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'token_per_unit must be a number with up to 2 decimal places' })
  @Min(0.01, { message: 'token_per_unit must be greater than 0' })
  @Max(99999999.99, { message: 'token_per_unit must be <= 99999999.99' })
  token_per_unit!: number;

  @ApiProperty({ enum: ConfigStatus, example: ConfigStatus.ACTIVE, required: false, default: ConfigStatus.ACTIVE })
  @IsOptional()
  @IsEnum(ConfigStatus, { message: 'status must be one of: active, inactive' })
  status?: ConfigStatus;
}
