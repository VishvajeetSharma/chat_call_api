import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsNumber, IsOptional, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PlanStatus } from '../../common/enums';

export class ListMasterPlansQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Field to sort by',
    default: 'display_order',
    enum: [
      'created_at',
      'updated_at',
      'price',
      'tokens',
      'validity_days',
      'discount_percentage',
      'display_order',
      'plan_name',
      'is_popular',
      'is_recommended',
    ],
  })
  @IsOptional()
  @IsIn([
    'created_at',
    'updated_at',
    'price',
    'tokens',
    'validity_days',
    'discount_percentage',
    'display_order',
    'plan_name',
    'is_popular',
    'is_recommended',
  ])
  sortBy?: string = 'display_order';

  @ApiPropertyOptional({ enum: PlanStatus, description: 'Filter by status (admin only)' })
  @IsOptional()
  @IsEnum(PlanStatus)
  status?: PlanStatus;

  @ApiPropertyOptional({ description: 'Filter by popular plans' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  is_popular?: boolean;

  @ApiPropertyOptional({ description: 'Filter by recommended plans' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  is_recommended?: boolean;

  @ApiPropertyOptional({ description: 'Minimum plan price, inclusive' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  min_price?: number;

  @ApiPropertyOptional({ description: 'Maximum plan price, inclusive' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  max_price?: number;
}
