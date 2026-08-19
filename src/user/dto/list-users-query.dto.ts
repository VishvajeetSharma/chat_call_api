import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Gender, UserStatus } from '../../common/enums';

// Extends the shared pagination/search/sort params with user-list-specific filters.
export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Field to sort by',
    default: 'created_at',
    enum: ['created_at', 'updated_at', 'full_name', 'username'],
  })
  @IsOptional()
  @IsIn(['created_at', 'updated_at', 'full_name', 'username'])
  sortBy?: string = 'created_at';

  @ApiPropertyOptional({ enum: Gender, description: 'Filter by gender' })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({
    enum: UserStatus,
    description: 'Filter by status (admin only — regular users are always restricted to status=verified)',
  })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
