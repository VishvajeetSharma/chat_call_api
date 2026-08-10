import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

// Extends the shared pagination/search/sort params with user-list-specific filters.
// Kept as its own class so these filters don't leak into unrelated list endpoints.
export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Field to sort by',
    default: 'created_at',
    enum: ['created_at', 'updated_at', 'full_name', 'user_name', 'last_seen', 'last_login'],
  })
  @IsOptional()
  @IsIn(['created_at', 'updated_at', 'full_name', 'user_name', 'last_seen', 'last_login'])
  sortBy?: string = 'created_at';

  @ApiPropertyOptional({ description: 'Filter by gender', enum: ['male', 'female', 'other'] })
  @IsOptional()
  @IsIn(['male', 'female', 'other'])
  gender?: string;

  @ApiPropertyOptional({ description: 'Filter by active status (admin only)' })
  @IsOptional()
  @Type(() => Boolean)
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Filter by verified status (admin only)' })
  @IsOptional()
  @Type(() => Boolean)
  is_verified?: boolean;

  @ApiPropertyOptional({ description: 'Filter by blocked status (admin only)' })
  @IsOptional()
  @Type(() => Boolean)
  is_blocked?: boolean;

  @ApiPropertyOptional({ description: 'Filter by deleted status (admin only)' })
  @IsOptional()
  @Type(() => Boolean)
  is_deleted?: boolean;
}
