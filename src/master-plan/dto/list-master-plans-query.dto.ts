import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PlanStatus } from '../../common/enums';

export class ListMasterPlansQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Field to sort by',
    default: 'display_order',
    enum: ['created_at', 'updated_at', 'price', 'display_order', 'plan_name'],
  })
  @IsOptional()
  @IsIn(['created_at', 'updated_at', 'price', 'display_order', 'plan_name'])
  sortBy?: string = 'display_order';

  @ApiPropertyOptional({ enum: PlanStatus, description: 'Filter by status (admin only)' })
  @IsOptional()
  @IsEnum(PlanStatus)
  status?: PlanStatus;
}
