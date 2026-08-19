import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ExistenceCheckResponseDto {
  @ApiProperty({ description: 'Whether a matching record already exists' })
  exists!: boolean;

  @ApiPropertyOptional({ description: 'Extra context when exists=true (e.g. belongs to a deleted account)' })
  reason?: string;
}
