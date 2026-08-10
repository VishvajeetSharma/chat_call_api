import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { PaymentMethod, PaymentStatus } from '../../common/enums';

export class CreateSubscriptionDto {
  @ApiProperty({ description: 'user_id of the subscriber' })
  @IsUUID(undefined, { message: 'user_id must be a valid UUID' })
  @IsNotEmpty({ message: 'user_id is required' })
  user_id: string;

  @ApiProperty({ description: 'master_plan_id of the purchased plan' })
  @IsUUID(undefined, { message: 'plan_id must be a valid UUID' })
  @IsNotEmpty({ message: 'plan_id is required' })
  plan_id: string;

  @ApiPropertyOptional({ description: 'Amount actually paid; defaults to the plan price if omitted' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount_paid?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payment_id?: string;

  @ApiPropertyOptional({ enum: PaymentMethod, default: PaymentMethod.UPI })
  @IsOptional()
  @IsEnum(PaymentMethod)
  payment_method?: PaymentMethod;

  @ApiPropertyOptional({ enum: PaymentStatus, default: PaymentStatus.PAID, description: 'Defaults to paid for admin-granted subscriptions' })
  @IsOptional()
  @IsEnum(PaymentStatus)
  payment_status?: PaymentStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  auto_renew?: boolean;
}
