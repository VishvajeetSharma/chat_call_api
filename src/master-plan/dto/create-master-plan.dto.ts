import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateMasterPlanDto {
  @ApiProperty({ example: 'Gold Monthly', description: 'Unique plan name' })
  @IsString()
  @IsNotEmpty({ message: 'plan_name is required' })
  @MaxLength(100)
  plan_name!: string;

  @ApiProperty({ example: 499.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'price must be a number with up to 2 decimal places' })
  @Min(0, { message: 'price must be >= 0' })
  price!: number;

  @ApiProperty({ example: 1000, description: 'Tokens included with this plan' })
  @IsInt()
  @Min(1, { message: 'tokens must be >= 1' })
  tokens!: number;

  @ApiProperty({ example: 30, description: 'Plan validity in days' })
  @IsInt()
  @Min(1, { message: 'validity_days must be >= 1' })
  validity_days!: number;

  @ApiPropertyOptional({ example: 'Best for casual users' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 10.5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'discount_percentage must be a number with up to 2 decimal places' })
  @Min(0)
  @Max(100)
  discount_percentage?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_popular?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_recommended?: boolean;

  @ApiPropertyOptional({ default: 0, description: 'Lower numbers display first' })
  @IsOptional()
  @IsInt()
  @Min(0)
  display_order?: number;
}
