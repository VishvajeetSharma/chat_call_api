import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { SubscriptionStatus } from '../../common/enums';

export class ListSubscriptionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Field to sort by',
    default: 'created_at',
    enum: ['created_at', 'updated_at', 'start_date', 'expiry_date', 'amount_paid'],
  })
  @IsOptional()
  @IsIn(['created_at', 'updated_at', 'start_date', 'expiry_date', 'amount_paid'])
  sortBy?: string = 'created_at';

  @ApiPropertyOptional({ enum: SubscriptionStatus, description: 'Filter by status (admin only)' })
  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;

  @ApiPropertyOptional({ description: 'Include soft-deleted subscriptions (admin only)', default: false })
  @IsOptional()
  @Type(() => Boolean)
  include_deleted?: boolean;
}
