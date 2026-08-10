import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ConfigStatus, FeatureName, UsageUnit } from '../../common/enums';

export class ListMasterUsageConfigQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Field to sort by',
    default: 'created_at',
    enum: ['created_at', 'updated_at', 'token_per_unit', 'feature_name'],
  })
  @IsOptional()
  @IsIn(['created_at', 'updated_at', 'token_per_unit', 'feature_name'])
  sortBy?: string = 'created_at';

  @ApiPropertyOptional({ enum: FeatureName, description: 'Filter by feature' })
  @IsOptional()
  @IsEnum(FeatureName)
  feature_name?: FeatureName;

  @ApiPropertyOptional({ enum: UsageUnit, description: 'Filter by usage unit' })
  @IsOptional()
  @IsEnum(UsageUnit)
  usage_unit?: UsageUnit;

  @ApiPropertyOptional({ enum: ConfigStatus, description: 'Filter by status' })
  @IsOptional()
  @IsEnum(ConfigStatus)
  status?: ConfigStatus;
}
