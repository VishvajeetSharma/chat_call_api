import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class BlockUserByAdminDto {
  @ApiPropertyOptional({ example: 'Repeated harassment reports' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
