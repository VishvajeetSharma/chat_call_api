import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { PaymentStatus, SubscriptionStatus } from '../../common/enums';

// Admin-only edits to an existing subscription. Purchase-time fields (user_id, plan_id,
// amount_paid, payment_method) are immutable after creation — use cancel/status transitions
// or create a new subscription instead of mutating purchase history.
export class UpdateSubscriptionDto {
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
