import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';
import { ReferenceType } from '../../common/enums';

export class DeductTokenDto {
  @ApiProperty({ description: 'Number of tokens to deduct', example: 50 })
  @IsInt()
  @IsPositive()
  amount!: number;

  @ApiProperty({
    description: 'Feature/action causing the deduction',
    enum: ReferenceType,
    example: ReferenceType.CALL,
  })
  @IsEnum(ReferenceType)
  reference_type!: ReferenceType;

  @ApiPropertyOptional({ description: 'External reference ID (e.g., call ID or chat session ID)', example: 'CALL-000123' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference_id?: string;

  @ApiPropertyOptional({ description: 'Optional human-readable description', example: 'Tokens used for voice call' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
