import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { PaymentStatus, SubscriptionStatus } from '../../common/enums';

export class UpdatePlanDto {
  @ApiPropertyOptional({ enum: SubscriptionStatus })
  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;

  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  payment_status?: PaymentStatus;

  @ApiPropertyOptional({ description: 'Adjust remaining token balance' })
  @IsOptional()
  @IsInt()
  @Min(0)
  remaining_tokens?: number;

  @ApiPropertyOptional({ description: 'Extend/shorten expiry' })
  @IsOptional()
  @IsDateString()
  expiry_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  auto_renew?: boolean;
}
