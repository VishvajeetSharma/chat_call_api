import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';
import { ReferenceType } from '../../common/enums';

export class RefundTokenDto {
  @ApiProperty({ description: 'Number of tokens to refund/credit back', example: 50 })
  @IsInt()
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({
    description: 'Reference type for refund',
    enum: ReferenceType,
    default: ReferenceType.REFUND,
  })
  @IsOptional()
  @IsEnum(ReferenceType)
  reference_type?: ReferenceType;

  @ApiPropertyOptional({ description: 'Original reference ID (e.g. failed call ID)', example: 'CALL-000123' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference_id?: string;

  @ApiPropertyOptional({ description: 'Reason for refund', example: 'Call dropped due to network issue' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
